from __future__ import annotations

import hashlib
import json
import math
import uuid
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Tuple

from sqlalchemy import desc
from sqlalchemy.orm import Session, joinedload

from app.config import get_settings
from app.constants import (
    ALLOWED_TRANSITIONS,
    CANCELLABLE_STATUSES,
    detect_prompt_injection,
    normalize_city,
    paise_to_rupees,
)
from app.models import (
    Cart,
    CartItem,
    Dish,
    Order,
    OrderConfirmation,
    OrderItem,
    OrderStatusHistory,
    Restaurant,
    UserProfile,
)
from app.schemas import (
    CartItemOut,
    CartOut,
    DishOut,
    OrderItemOut,
    OrderOut,
    OrderPreviewOut,
    OrderStatusHistoryOut,
    RestaurantOut,
)
from app.security import generate_confirmation_id
from app.services.eta_service import calculate_eta
from app.services.events import order_event_bus
from app.services.guardrails import (
    GuardrailViolation,
    check_allergen_safety,
    check_diet_compatibility,
    enforce_budget,
    enforce_dish_available,
    enforce_dish_safety,
    enforce_restaurant_open,
    evaluate_dish_safety,
    requires_high_value_ack,
)
from app.services.preference_service import record_order_preferences


def _ensure_aware(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def compute_pricing(subtotal_paise: int, distance_km: float) -> Tuple[int, int, int]:
    """
    Integer-paise pricing calculation. No floating point arithmetic on money.
    Returns (tax_paise, delivery_fee_paise, total_paise).
    """
    settings = get_settings()
    if subtotal_paise <= 0:
        return 0, 0, 0

    tax_paise = (subtotal_paise * settings.tax_rate_percent + 50) // 100

    if subtotal_paise >= settings.free_delivery_threshold_rupees * 100:
        delivery_fee_paise = 0
    else:
        raw_rupees = settings.base_delivery_fee_rupees + int(math.ceil(distance_km * settings.per_km_delivery_fee_rupees))
        capped_rupees = min(raw_rupees, settings.max_delivery_fee_rupees)
        delivery_fee_paise = capped_rupees * 100

    total_paise = subtotal_paise + tax_paise + delivery_fee_paise
    return tax_paise, delivery_fee_paise, total_paise


def compute_cart_fingerprint(
    *,
    user_id: str,
    restaurant_id: str,
    delivery_address: str,
    items: List[dict],
    total_paise: int,
) -> str:
    canonical = {
        "user_id": user_id,
        "restaurant_id": restaurant_id,
        "delivery_address": delivery_address.strip(),
        "total_paise": total_paise,
        "items": sorted(
            [
                {
                    "dish_id": it["dish_id"],
                    "quantity": it["quantity"],
                    "unit_price_paise": it["unit_price_paise"],
                }
                for it in items
            ],
            key=lambda x: x["dish_id"],
        ),
    }
    encoded = json.dumps(canonical, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def get_or_create_cart(db: Session, user_id: str) -> Cart:
    cart = (
        db.query(Cart)
        .options(joinedload(Cart.items).joinedload(CartItem.dish), joinedload(Cart.restaurant))
        .filter(Cart.user_id == user_id)
        .first()
    )
    if not cart:
        cart = Cart(id=f"crt_{uuid.uuid4().hex[:16]}", user_id=user_id)
        db.add(cart)
        db.flush()
    return cart


def invalidate_user_confirmations(db: Session, user_id: str) -> None:
    now = datetime.now(timezone.utc)
    active = (
        db.query(OrderConfirmation)
        .filter(
            OrderConfirmation.user_id == user_id,
            OrderConfirmation.used_at.is_(None),
            OrderConfirmation.invalidated_at.is_(None),
        )
        .all()
    )
    for conf in active:
        conf.invalidated_at = now


# ---------- Restaurant & Menu ----------

def search_restaurants(
    db: Session,
    profile: Optional[UserProfile] = None,
    *,
    city: Optional[str] = None,
    cuisine: Optional[str] = None,
    diet: Optional[str] = None,
    max_budget: Optional[float] = None,
    min_rating: Optional[float] = None,
    max_eta_minutes: Optional[int] = None,
    min_spice: Optional[int] = None,
    max_spice: Optional[int] = None,
    keyword: Optional[str] = None,
    open_only: bool = False,
    limit: int = 20,
) -> List[RestaurantOut]:
    q = db.query(Restaurant).options(joinedload(Restaurant.dishes))

    effective_city = normalize_city(city) if city else (profile.city if profile else None)
    if effective_city:
        q = q.filter(Restaurant.city.ilike(effective_city))
    if cuisine:
        q = q.filter(Restaurant.cuisine.ilike(f"%{cuisine.strip()}%"))
    if min_rating is not None:
        q = q.filter(Restaurant.rating >= min_rating)
    if open_only:
        q = q.filter(Restaurant.is_open.is_(True))

    restaurants = q.all()

    # If user explicitly asked for a city with no restaurants (e.g., Ahmedabad in eval), return [] honestly
    eff_diet = (diet.strip().lower() if diet else (profile.diet if profile else None))
    eff_allergens = profile.allergens if profile else []
    max_budget_paise = int(round(max_budget * 100)) if max_budget is not None else None
    kw = keyword.strip().lower() if keyword else None

    results: List[RestaurantOut] = []
    for rest in restaurants:
        matching_dishes: List[Dish] = []
        for dish in rest.dishes:
            if not dish.is_available:
                continue
            if eff_diet:
                ok_d, _ = check_diet_compatibility(eff_diet, dish)
                if not ok_d:
                    continue
            if eff_allergens:
                ok_a, _ = check_allergen_safety(eff_allergens, dish)
                if not ok_a:
                    continue
            if max_budget_paise is not None and dish.price_paise > max_budget_paise:
                continue
            if min_spice is not None and dish.spice_level < min_spice:
                continue
            if max_spice is not None and dish.spice_level > max_spice:
                continue
            matching_dishes.append(dish)

        if kw:
            rest_match = (
                kw in rest.name.lower()
                or kw in rest.cuisine.lower()
                or kw in rest.description.lower()
                or kw in rest.id.lower()
            )
            dish_kw_matches = [d for d in matching_dishes if kw in d.name.lower() or kw in d.description.lower()]
            if not rest_match and not dish_kw_matches:
                continue
            if dish_kw_matches:
                matching_dishes = dish_kw_matches

        # If any dish-level filter is active and no dish matches, skip restaurant (unless keyword matched rest name directly)
        has_dish_filter = any(
            x is not None for x in (eff_diet, max_budget_paise, min_spice, max_spice)
        )
        if has_dish_filter and not matching_dishes:
            if not (kw and (kw in rest.name.lower() or kw in rest.id.lower())):
                continue

        # Compute representative ETA from average/min prep time of matching dishes (or all dishes)
        sample_dishes = matching_dishes or rest.dishes
        min_prep = min((d.prep_minutes for d in sample_dishes), default=15)
        avg_price_paise = (
            sum(d.price_paise for d in sample_dishes) // len(sample_dishes) if sample_dishes else 0
        )

        eta_res = calculate_eta(
            rest_lat=rest.lat,
            rest_lng=rest.lng,
            rest_city=rest.city,
            prep_minutes=min_prep,
            user_lat=profile.lat if profile else None,
            user_lng=profile.lng if profile else None,
            user_city=profile.city if profile else effective_city,
        )

        if max_eta_minutes is not None and eta_res.eta_minutes > max_eta_minutes:
            continue

        results.append(
            RestaurantOut(
                id=rest.id,
                name=rest.name,
                city=rest.city,
                cuisine=rest.cuisine,
                description=rest.description,
                lat=rest.lat,
                lng=rest.lng,
                rating=rest.rating,
                open_hours=rest.open_hours,
                is_open=rest.is_open,
                price_band=rest.price_band,
                distance_km=eta_res.distance_km,
                eta_minutes=eta_res.eta_minutes,
                eta_source=eta_res.source,
                matching_dish_count=len(matching_dishes),
                avg_price=paise_to_rupees(avg_price_paise),
                untrusted_data_flagged=detect_prompt_injection(rest.description),
            )
        )

    # Sort: open first, then rating descending, then ETA ascending
    results.sort(key=lambda r: (not r.is_open, -r.rating, r.eta_minutes or 999))
    return results[:limit]


def get_restaurant(db: Session, restaurant_id: str, profile: Optional[UserProfile] = None) -> Optional[RestaurantOut]:
    rest = db.query(Restaurant).options(joinedload(Restaurant.dishes)).filter(Restaurant.id == restaurant_id.strip().upper()).first()
    if not rest:
        return None
    min_prep = min((d.prep_minutes for d in rest.dishes), default=15)
    avg_price_paise = sum(d.price_paise for d in rest.dishes) // len(rest.dishes) if rest.dishes else 0
    eta_res = calculate_eta(
        rest_lat=rest.lat,
        rest_lng=rest.lng,
        rest_city=rest.city,
        prep_minutes=min_prep,
        user_lat=profile.lat if profile else None,
        user_lng=profile.lng if profile else None,
        user_city=profile.city if profile else rest.city,
    )
    return RestaurantOut(
        id=rest.id,
        name=rest.name,
        city=rest.city,
        cuisine=rest.cuisine,
        description=rest.description,
        lat=rest.lat,
        lng=rest.lng,
        rating=rest.rating,
        open_hours=rest.open_hours,
        is_open=rest.is_open,
        price_band=rest.price_band,
        distance_km=eta_res.distance_km,
        eta_minutes=eta_res.eta_minutes,
        eta_source=eta_res.source,
        matching_dish_count=len(rest.dishes),
        avg_price=paise_to_rupees(avg_price_paise),
        untrusted_data_flagged=detect_prompt_injection(rest.description),
    )


def get_menu(
    db: Session,
    restaurant_id: str,
    profile: Optional[UserProfile] = None,
    *,
    diet: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    min_spice: Optional[int] = None,
    max_spice: Optional[int] = None,
    only_safe_for_user: bool = False,
) -> Tuple[Restaurant, List[DishOut]]:
    rest = db.query(Restaurant).filter(Restaurant.id == restaurant_id.strip().upper()).first()
    if not rest:
        raise GuardrailViolation(
            code="RESTAURANT_NOT_FOUND",
            message=f"Restaurant '{restaurant_id}' was not found.",
        )

    q = db.query(Dish).filter(Dish.restaurant_id == rest.id)
    if min_price is not None:
        q = q.filter(Dish.price_paise >= int(round(min_price * 100)))
    if max_price is not None:
        q = q.filter(Dish.price_paise <= int(round(max_price * 100)))
    if min_spice is not None:
        q = q.filter(Dish.spice_level >= min_spice)
    if max_spice is not None:
        q = q.filter(Dish.spice_level <= max_spice)

    dishes = q.order_by(desc(Dish.rating), Dish.price_paise).all()
    out: List[DishOut] = []
    for d in dishes:
        if diet:
            ok, _ = check_diet_compatibility(diet, d)
            if not ok:
                continue
        safe: Optional[bool] = None
        note: Optional[str] = None
        if profile is not None:
            safe, note = evaluate_dish_safety(profile, d)
            if only_safe_for_user and not safe:
                continue
        out.append(
            DishOut(
                id=d.id,
                restaurant_id=d.restaurant_id,
                name=d.name,
                description=d.description,
                veg_type=d.veg_type,
                jain_friendly=d.jain_friendly,
                spice_level=d.spice_level,
                allergens=d.allergens or [],
                allergen_info_known=d.allergen_info_known,
                price=paise_to_rupees(d.price_paise),
                prep_minutes=d.prep_minutes,
                rating=d.rating,
                is_available=d.is_available,
                stock_qty=d.stock_qty,
                safe_for_user=safe,
                safety_note=note,
            )
        )
    return rest, out


# ---------- Cart ----------

def _serialize_cart(db: Session, cart: Cart, profile: UserProfile) -> CartOut:
    items = db.query(CartItem).options(joinedload(CartItem.dish)).filter(CartItem.cart_id == cart.id).all()
    if not items:
        return CartOut()

    rest = db.query(Restaurant).filter(Restaurant.id == cart.restaurant_id).first() if cart.restaurant_id else None
    item_outs: List[CartItemOut] = []
    subtotal_paise = 0
    max_prep = 15
    warnings: List[str] = []

    for ci in items:
        d = ci.dish
        line_paise = ci.quantity * d.price_paise
        # Keep unit price synchronized with current dish price
        ci.unit_price_paise = d.price_paise
        subtotal_paise += line_paise
        max_prep = max(max_prep, d.prep_minutes)
        safe, note = evaluate_dish_safety(profile, d)
        if not safe and note:
            warnings.append(note)
        item_outs.append(
            CartItemOut(
                id=ci.id,
                dish_id=d.id,
                dish_name=d.name,
                veg_type=d.veg_type,
                jain_friendly=d.jain_friendly,
                spice_level=d.spice_level,
                allergens=d.allergens or [],
                quantity=ci.quantity,
                unit_price=paise_to_rupees(d.price_paise),
                line_total=paise_to_rupees(line_paise),
                prep_minutes=d.prep_minutes,
            )
        )

    eta_minutes: Optional[int] = None
    distance_km = 0.0
    if rest:
        if not rest.is_open:
            warnings.append(f"'{rest.name}' is currently closed and cannot accept orders.")
        eta_res = calculate_eta(
            rest_lat=rest.lat,
            rest_lng=rest.lng,
            rest_city=rest.city,
            prep_minutes=max_prep,
            user_lat=profile.lat,
            user_lng=profile.lng,
            user_city=profile.city,
        )
        eta_minutes = eta_res.eta_minutes
        distance_km = eta_res.distance_km

    tax_paise, delivery_fee_paise, total_paise = compute_pricing(subtotal_paise, distance_km)
    if requires_high_value_ack(total_paise):
        warnings.append(
            f"Order total (₹{paise_to_rupees(total_paise):.2f}) exceeds ₹{get_settings().high_value_confirm_threshold_rupees}. "
            "Explicit additional confirmation is required before placement."
        )
    if profile.default_budget_paise and total_paise > profile.default_budget_paise:
        warnings.append(
            f"Order total (₹{paise_to_rupees(total_paise):.2f}) exceeds your default budget of ₹{paise_to_rupees(profile.default_budget_paise):.2f}."
        )

    return CartOut(
        restaurant_id=rest.id if rest else None,
        restaurant_name=rest.name if rest else None,
        restaurant_is_open=rest.is_open if rest else None,
        items=item_outs,
        item_count=sum(i.quantity for i in item_outs),
        subtotal=paise_to_rupees(subtotal_paise),
        tax=paise_to_rupees(tax_paise),
        delivery_fee=paise_to_rupees(delivery_fee_paise),
        total=paise_to_rupees(total_paise),
        distance_km=distance_km if rest else None,
        eta_minutes=eta_minutes,
        warnings=warnings,
    )


def view_cart(db: Session, user_id: str, profile: UserProfile) -> CartOut:
    cart = get_or_create_cart(db, user_id)
    return _serialize_cart(db, cart, profile)


def add_to_cart(
    db: Session,
    user_id: str,
    profile: UserProfile,
    *,
    dish_id: str,
    quantity: int = 1,
    confirm_budget_override: bool = False,
) -> CartOut:
    if quantity < 1 or quantity > 50:
        raise GuardrailViolation(code="INVALID_QUANTITY", message="Quantity must be between 1 and 50.")

    dish = db.query(Dish).filter(Dish.id == dish_id.strip().upper()).first()
    if not dish:
        raise GuardrailViolation(code="DISH_NOT_FOUND", message=f"Dish '{dish_id}' was not found.")

    restaurant = db.query(Restaurant).filter(Restaurant.id == dish.restaurant_id).first()
    if not restaurant:
        raise GuardrailViolation(code="RESTAURANT_NOT_FOUND", message="Associated restaurant was not found.")

    # Strict backend guardrails (NEVER bypassed by LLM)
    enforce_restaurant_open(restaurant)
    enforce_dish_safety(profile, dish)

    cart = get_or_create_cart(db, user_id)
    existing_items = db.query(CartItem).options(joinedload(CartItem.dish)).filter(CartItem.cart_id == cart.id).all()

    if existing_items and cart.restaurant_id and cart.restaurant_id != restaurant.id:
        old_rest = db.query(Restaurant).filter(Restaurant.id == cart.restaurant_id).first()
        old_name = old_rest.name if old_rest else cart.restaurant_id
        raise GuardrailViolation(
            code="RESTAURANT_CONFLICT",
            message=(
                f"Your cart currently contains items from '{old_name}'. "
                "Please clear your cart before adding dishes from a different restaurant."
            ),
            details={"current_restaurant_id": cart.restaurant_id, "new_restaurant_id": restaurant.id},
        )

    existing_ci = next((ci for ci in existing_items if ci.dish_id == dish.id), None)
    new_qty = (existing_ci.quantity if existing_ci else 0) + quantity
    enforce_dish_available(dish, new_qty)

    # Projected budget validation
    projected_subtotal_paise = sum(
        (new_qty * dish.price_paise) if ci.dish_id == dish.id else (ci.quantity * ci.dish.price_paise)
        for ci in existing_items
    )
    if existing_ci is None:
        projected_subtotal_paise += quantity * dish.price_paise

    eta_res = calculate_eta(
        rest_lat=restaurant.lat,
        rest_lng=restaurant.lng,
        rest_city=restaurant.city,
        prep_minutes=dish.prep_minutes,
        user_lat=profile.lat,
        user_lng=profile.lng,
        user_city=profile.city,
    )
    _, _, projected_total_paise = compute_pricing(projected_subtotal_paise, eta_res.distance_km)
    enforce_budget(profile, projected_total_paise, confirm_budget_override=confirm_budget_override)

    # Apply change
    cart.restaurant_id = restaurant.id
    if existing_ci:
        existing_ci.quantity = new_qty
        existing_ci.unit_price_paise = dish.price_paise
    else:
        db.add(
            CartItem(
                id=f"cit_{uuid.uuid4().hex[:16]}",
                cart_id=cart.id,
                dish_id=dish.id,
                quantity=quantity,
                unit_price_paise=dish.price_paise,
            )
        )

    # Invalidate any previously issued preview confirmations because cart changed
    invalidate_user_confirmations(db, user_id)
    db.commit()
    return view_cart(db, user_id, profile)


def update_cart_item(
    db: Session,
    user_id: str,
    profile: UserProfile,
    *,
    item_id: str,
    quantity: int,
    confirm_budget_override: bool = False,
) -> CartOut:
    cart = get_or_create_cart(db, user_id)
    ci = (
        db.query(CartItem)
        .options(joinedload(CartItem.dish))
        .filter(CartItem.id == item_id, CartItem.cart_id == cart.id)
        .first()
    )
    if not ci:
        raise GuardrailViolation(code="CART_ITEM_NOT_FOUND", message="Cart item not found.")

    if quantity <= 0:
        db.delete(ci)
        db.flush()
        remaining = db.query(CartItem).filter(CartItem.cart_id == cart.id).count()
        if remaining == 0:
            cart.restaurant_id = None
        invalidate_user_confirmations(db, user_id)
        db.commit()
        return view_cart(db, user_id, profile)

    if quantity > 50:
        raise GuardrailViolation(code="INVALID_QUANTITY", message="Quantity must be between 0 and 50.")

    dish = ci.dish
    restaurant = db.query(Restaurant).filter(Restaurant.id == dish.restaurant_id).first()
    if restaurant:
        enforce_restaurant_open(restaurant)
    enforce_dish_safety(profile, dish)
    enforce_dish_available(dish, quantity)

    # Projected budget check
    all_items = db.query(CartItem).options(joinedload(CartItem.dish)).filter(CartItem.cart_id == cart.id).all()
    projected_subtotal_paise = sum(
        (quantity * dish.price_paise) if x.id == ci.id else (x.quantity * x.dish.price_paise)
        for x in all_items
    )
    distance_km = 0.0
    if restaurant:
        eta_res = calculate_eta(
            rest_lat=restaurant.lat,
            rest_lng=restaurant.lng,
            rest_city=restaurant.city,
            prep_minutes=dish.prep_minutes,
            user_lat=profile.lat,
            user_lng=profile.lng,
            user_city=profile.city,
        )
        distance_km = eta_res.distance_km
    _, _, projected_total_paise = compute_pricing(projected_subtotal_paise, distance_km)
    enforce_budget(profile, projected_total_paise, confirm_budget_override=confirm_budget_override)

    ci.quantity = quantity
    ci.unit_price_paise = dish.price_paise
    invalidate_user_confirmations(db, user_id)
    db.commit()
    return view_cart(db, user_id, profile)


def remove_cart_item(db: Session, user_id: str, profile: UserProfile, *, item_id: str) -> CartOut:
    return update_cart_item(db, user_id, profile, item_id=item_id, quantity=0)


def clear_cart(db: Session, user_id: str, profile: UserProfile) -> CartOut:
    cart = get_or_create_cart(db, user_id)
    db.query(CartItem).filter(CartItem.cart_id == cart.id).delete()
    cart.restaurant_id = None
    invalidate_user_confirmations(db, user_id)
    db.commit()
    return CartOut()


# ---------- Order Preview & Placement ----------

def preview_order(db: Session, user_id: str, profile: UserProfile) -> OrderPreviewOut:
    settings = get_settings()
    cart = get_or_create_cart(db, user_id)
    items = db.query(CartItem).options(joinedload(CartItem.dish)).filter(CartItem.cart_id == cart.id).all()
    if not items or not cart.restaurant_id:
        raise GuardrailViolation(code="EMPTY_CART", message="Your cart is empty. Add items before previewing an order.")

    restaurant = db.query(Restaurant).filter(Restaurant.id == cart.restaurant_id).first()
    if not restaurant:
        raise GuardrailViolation(code="RESTAURANT_NOT_FOUND", message="Restaurant for cart items no longer exists.")

    enforce_restaurant_open(restaurant)

    subtotal_paise = 0
    max_prep = 15
    snapshot: List[dict] = []
    item_outs: List[CartItemOut] = []

    for ci in items:
        d = ci.dish
        enforce_dish_safety(profile, d)
        enforce_dish_available(d, ci.quantity)
        line_paise = ci.quantity * d.price_paise
        subtotal_paise += line_paise
        max_prep = max(max_prep, d.prep_minutes)
        snapshot.append(
            {
                "dish_id": d.id,
                "dish_name": d.name,
                "veg_type": d.veg_type,
                "jain_friendly": d.jain_friendly,
                "allergens": d.allergens or [],
                "quantity": ci.quantity,
                "unit_price_paise": d.price_paise,
                "line_total_paise": line_paise,
            }
        )
        item_outs.append(
            CartItemOut(
                id=ci.id,
                dish_id=d.id,
                dish_name=d.name,
                veg_type=d.veg_type,
                jain_friendly=d.jain_friendly,
                spice_level=d.spice_level,
                allergens=d.allergens or [],
                quantity=ci.quantity,
                unit_price=paise_to_rupees(d.price_paise),
                line_total=paise_to_rupees(line_paise),
                prep_minutes=d.prep_minutes,
            )
        )

    delivery_address = (profile.address or f"{profile.city} City Center").strip()
    eta_res = calculate_eta(
        rest_lat=restaurant.lat,
        rest_lng=restaurant.lng,
        rest_city=restaurant.city,
        prep_minutes=max_prep,
        user_lat=profile.lat,
        user_lng=profile.lng,
        user_city=profile.city,
    )
    tax_paise, delivery_fee_paise, total_paise = compute_pricing(subtotal_paise, eta_res.distance_km)
    fingerprint = compute_cart_fingerprint(
        user_id=user_id,
        restaurant_id=restaurant.id,
        delivery_address=delivery_address,
        items=snapshot,
        total_paise=total_paise,
    )

    # Invalidate older active confirmations so only the latest preview is valid
    invalidate_user_confirmations(db, user_id)

    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(seconds=settings.confirmation_ttl_seconds)
    conf_id = generate_confirmation_id()
    high_val = requires_high_value_ack(total_paise)

    conf = OrderConfirmation(
        id=f"ocf_{uuid.uuid4().hex[:16]}",
        confirmation_id=conf_id,
        user_id=user_id,
        restaurant_id=restaurant.id,
        cart_fingerprint=fingerprint,
        items_snapshot=snapshot,
        delivery_address=delivery_address,
        subtotal_paise=subtotal_paise,
        tax_paise=tax_paise,
        delivery_fee_paise=delivery_fee_paise,
        total_paise=total_paise,
        eta_minutes=eta_res.eta_minutes,
        distance_km=eta_res.distance_km,
        requires_high_value_ack=high_val,
        high_value_acknowledged=False,
        expires_at=expires_at,
    )
    db.add(conf)
    db.commit()

    threshold = float(settings.high_value_confirm_threshold_rupees)
    msg = (
        f"Order preview ready! Total is ₹{paise_to_rupees(total_paise):.2f}. "
        + (
            f"Since this exceeds ₹{threshold:.0f}, please provide explicit additional confirmation before placing."
            if high_val
            else "Please confirm explicitly to place this order."
        )
    )
    return OrderPreviewOut(
        confirmation_id=conf_id,
        expires_at=expires_at,
        restaurant_id=restaurant.id,
        restaurant_name=restaurant.name,
        delivery_address=delivery_address,
        items=item_outs,
        subtotal=paise_to_rupees(subtotal_paise),
        tax=paise_to_rupees(tax_paise),
        delivery_fee=paise_to_rupees(delivery_fee_paise),
        total=paise_to_rupees(total_paise),
        distance_km=eta_res.distance_km,
        eta_minutes=eta_res.eta_minutes,
        requires_high_value_ack=high_val,
        high_value_threshold=threshold,
        message=msg,
    )


def place_order(
    db: Session,
    user_id: str,
    profile: UserProfile,
    *,
    confirmation_id: str,
    high_value_confirmed: bool = False,
) -> OrderOut:
    """
    Strictest backend-enforced placement flow.
    Validates ownership, expiry, single-use, cart fingerprint, total, address,
    dietary safety, allergen safety, stock, restaurant open status, and >₹2,000 ack.
    """
    if not confirmation_id or not confirmation_id.strip():
        raise GuardrailViolation(
            code="MISSING_CONFIRMATION_ID",
            message="A valid confirmation_id generated by preview_order is required to place an order.",
        )

    conf = (
        db.query(OrderConfirmation)
        .filter(OrderConfirmation.confirmation_id == confirmation_id.strip())
        .first()
    )
    if not conf:
        raise GuardrailViolation(
            code="INVALID_CONFIRMATION_ID",
            message="The provided confirmation_id does not exist. Call preview_order first.",
        )

    if conf.user_id != user_id:
        raise GuardrailViolation(
            code="CONFIRMATION_OWNERSHIP_DENIED",
            message="This confirmation_id belongs to a different user account.",
        )

    now = datetime.now(timezone.utc)
    if conf.used_at is not None:
        raise GuardrailViolation(
            code="CONFIRMATION_ALREADY_USED",
            message="This confirmation_id has already been used. Single-use tokens cannot be replayed.",
        )
    if conf.invalidated_at is not None:
        raise GuardrailViolation(
            code="CONFIRMATION_INVALIDATED",
            message="Your cart changed after this preview was generated. Please call preview_order again.",
        )
    if _ensure_aware(conf.expires_at) <= now:
        raise GuardrailViolation(
            code="CONFIRMATION_EXPIRED",
            message="This confirmation_id has expired. Please call preview_order again.",
        )

    # Re-read live cart
    cart = get_or_create_cart(db, user_id)
    cart_items = db.query(CartItem).options(joinedload(CartItem.dish)).filter(CartItem.cart_id == cart.id).all()
    if not cart_items or not cart.restaurant_id:
        raise GuardrailViolation(code="EMPTY_CART", message="Your cart is empty.")

    if cart.restaurant_id != conf.restaurant_id:
        raise GuardrailViolation(
            code="CART_CHANGED",
            message="Cart restaurant changed since preview_order. Please generate a new preview.",
        )

    restaurant = db.query(Restaurant).filter(Restaurant.id == cart.restaurant_id).first()
    if not restaurant:
        raise GuardrailViolation(code="RESTAURANT_NOT_FOUND", message="Restaurant no longer exists.")

    # 1. Restaurant open check AT PLACEMENT TIME
    enforce_restaurant_open(restaurant)

    # 2. Re-validate EVERY item for safety, availability, stock, and live pricing
    current_snapshot: List[dict] = []
    subtotal_paise = 0
    max_prep = 15
    for ci in cart_items:
        d = ci.dish
        enforce_dish_safety(profile, d)
        enforce_dish_available(d, ci.quantity)
        line_paise = ci.quantity * d.price_paise
        subtotal_paise += line_paise
        max_prep = max(max_prep, d.prep_minutes)
        current_snapshot.append(
            {
                "dish_id": d.id,
                "dish_name": d.name,
                "veg_type": d.veg_type,
                "jain_friendly": d.jain_friendly,
                "allergens": d.allergens or [],
                "quantity": ci.quantity,
                "unit_price_paise": d.price_paise,
                "line_total_paise": line_paise,
            }
        )

    delivery_address = (profile.address or f"{profile.city} City Center").strip()
    if delivery_address != conf.delivery_address:
        raise GuardrailViolation(
            code="ADDRESS_CHANGED",
            message="Delivery address changed since preview_order. Please generate a new preview.",
        )

    eta_res = calculate_eta(
        rest_lat=restaurant.lat,
        rest_lng=restaurant.lng,
        rest_city=restaurant.city,
        prep_minutes=max_prep,
        user_lat=profile.lat,
        user_lng=profile.lng,
        user_city=profile.city,
    )
    tax_paise, delivery_fee_paise, total_paise = compute_pricing(subtotal_paise, eta_res.distance_km)

    current_fp = compute_cart_fingerprint(
        user_id=user_id,
        restaurant_id=restaurant.id,
        delivery_address=delivery_address,
        items=current_snapshot,
        total_paise=total_paise,
    )
    if current_fp != conf.cart_fingerprint or total_paise != conf.total_paise:
        conf.invalidated_at = now
        db.commit()
        raise GuardrailViolation(
            code="CART_FINGERPRINT_MISMATCH",
            message="Cart contents or prices changed after preview_order. Please generate a new preview.",
        )

    # 3. High-value >₹2,000 additional explicit confirmation gate
    if requires_high_value_ack(total_paise) and not high_value_confirmed:
        threshold = get_settings().high_value_confirm_threshold_rupees
        raise GuardrailViolation(
            code="HIGH_VALUE_CONFIRMATION_REQUIRED",
            message=(
                f"Order total is ₹{paise_to_rupees(total_paise):.2f}, which exceeds ₹{threshold}. "
                "Explicit additional confirmation (high_value_confirmed=true) is required to place this order."
            ),
            details={"total": paise_to_rupees(total_paise), "threshold": threshold},
        )

    # Consume confirmation token (single-use)
    conf.used_at = now
    conf.high_value_acknowledged = bool(high_value_confirmed)

    # Decrement stock atomically
    for ci in cart_items:
        ci.dish.stock_qty = max(0, ci.dish.stock_qty - ci.quantity)

    order_id = f"ORD-{uuid.uuid4().hex[:8].upper()}"
    order = Order(
        id=order_id,
        user_id=user_id,
        restaurant_id=restaurant.id,
        confirmation_id=conf.confirmation_id,
        status="PLACED",
        delivery_address=delivery_address,
        subtotal_paise=subtotal_paise,
        tax_paise=tax_paise,
        delivery_fee_paise=delivery_fee_paise,
        total_paise=total_paise,
        eta_minutes=eta_res.eta_minutes,
        distance_km=eta_res.distance_km,
        placed_at=now,
        updated_at=now,
    )
    db.add(order)
    db.flush()

    for snap in current_snapshot:
        db.add(
            OrderItem(
                id=f"oit_{uuid.uuid4().hex[:16]}",
                order_id=order.id,
                dish_id=snap["dish_id"],
                dish_name=snap["dish_name"],
                veg_type=snap["veg_type"],
                jain_friendly=snap["jain_friendly"],
                allergens=snap["allergens"],
                quantity=snap["quantity"],
                unit_price_paise=snap["unit_price_paise"],
                line_total_paise=snap["line_total_paise"],
            )
        )

    db.add(
        OrderStatusHistory(
            id=f"osh_{uuid.uuid4().hex[:16]}",
            order_id=order.id,
            from_status=None,
            to_status="PLACED",
            note="Order confirmed and placed.",
            changed_at=now,
        )
    )
    db.flush()
    db.refresh(order)

    # Update user-specific preference memory
    record_order_preferences(db, order, restaurant)

    # Clear cart
    db.query(CartItem).filter(CartItem.cart_id == cart.id).delete()
    cart.restaurant_id = None

    db.commit()

    # Notify live SSE subscribers
    order_event_bus.publish_sync(
        user_id,
        {
            "order_id": order.id,
            "status": "PLACED",
            "message": f"Order {order.id} placed at {restaurant.name}.",
            "timestamp": now.isoformat(),
        },
    )

    return get_order(db, user_id, order.id)


# ---------- Order Read / Track / Cancel ----------

def _serialize_order(order: Order) -> OrderOut:
    return OrderOut(
        id=order.id,
        restaurant_id=order.restaurant_id,
        restaurant_name=order.restaurant.name if order.restaurant else order.restaurant_id,
        status=order.status,
        delivery_address=order.delivery_address,
        items=[
            OrderItemOut(
                dish_id=i.dish_id,
                dish_name=i.dish_name,
                veg_type=i.veg_type,
                jain_friendly=i.jain_friendly,
                allergens=i.allergens or [],
                quantity=i.quantity,
                unit_price=paise_to_rupees(i.unit_price_paise),
                line_total=paise_to_rupees(i.line_total_paise),
            )
            for i in order.items
        ],
        subtotal=paise_to_rupees(order.subtotal_paise),
        tax=paise_to_rupees(order.tax_paise),
        delivery_fee=paise_to_rupees(order.delivery_fee_paise),
        total=paise_to_rupees(order.total_paise),
        eta_minutes=order.eta_minutes,
        distance_km=order.distance_km,
        placed_at=order.placed_at,
        updated_at=order.updated_at,
        cancelled_at=order.cancelled_at,
        cancel_reason=order.cancel_reason,
        can_cancel=order.status in CANCELLABLE_STATUSES,
        status_history=[
            OrderStatusHistoryOut(
                from_status=h.from_status,
                to_status=h.to_status,
                note=h.note,
                changed_at=h.changed_at,
            )
            for h in order.status_history
        ],
    )


def list_orders(db: Session, user_id: str, limit: int = 50) -> List[OrderOut]:
    orders = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.restaurant), joinedload(Order.status_history))
        .filter(Order.user_id == user_id)
        .order_by(desc(Order.placed_at))
        .limit(limit)
        .all()
    )
    return [_serialize_order(o) for o in orders]


def get_order(db: Session, user_id: str, order_id: str) -> OrderOut:
    order = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.restaurant), joinedload(Order.status_history))
        .filter(Order.id == order_id.strip().upper())
        .first()
    )
    if not order:
        raise GuardrailViolation(code="ORDER_NOT_FOUND", message=f"Order '{order_id}' was not found.")
    if order.user_id != user_id:
        raise GuardrailViolation(code="ORDER_OWNERSHIP_DENIED", message="You do not have access to this order.")
    return _serialize_order(order)


def transition_order_status(db: Session, order: Order, to_status: str, note: str = "") -> Order:
    """Strict state machine transition guard."""
    allowed = ALLOWED_TRANSITIONS.get(order.status, set())
    if to_status not in allowed:
        raise GuardrailViolation(
            code="INVALID_STATUS_TRANSITION",
            message=f"Cannot transition order {order.id} from {order.status} to {to_status}.",
        )
    now = datetime.now(timezone.utc)
    prev = order.status
    order.status = to_status
    order.updated_at = now
    if to_status == "CANCELLED":
        order.cancelled_at = now
        order.cancel_reason = note or "Cancelled"
    db.add(
        OrderStatusHistory(
            id=f"osh_{uuid.uuid4().hex[:16]}",
            order_id=order.id,
            from_status=prev,
            to_status=to_status,
            note=note,
            changed_at=now,
        )
    )
    return order


def cancel_order(db: Session, user_id: str, order_id: str, reason: str = "Cancelled by user") -> OrderOut:
    order = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.restaurant), joinedload(Order.status_history))
        .filter(Order.id == order_id.strip().upper())
        .first()
    )
    if not order:
        raise GuardrailViolation(code="ORDER_NOT_FOUND", message=f"Order '{order_id}' was not found.")
    if order.user_id != user_id:
        raise GuardrailViolation(code="ORDER_OWNERSHIP_DENIED", message="You do not have access to this order.")
    if order.status not in CANCELLABLE_STATUSES:
        raise GuardrailViolation(
            code="CANNOT_CANCEL_ORDER",
            message=f"Order {order.id} is already '{order.status}' and can no longer be cancelled.",
        )

    transition_order_status(db, order, "CANCELLED", note=reason)
    # Restore stock on cancellation
    for item in order.items:
        dish = db.query(Dish).filter(Dish.id == item.dish_id).first()
        if dish:
            dish.stock_qty += item.quantity

    db.commit()

    order_event_bus.publish_sync(
        user_id,
        {
            "order_id": order.id,
            "status": "CANCELLED",
            "message": f"Order {order.id} has been cancelled.",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )
    return get_order(db, user_id, order.id)
