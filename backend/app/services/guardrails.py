from __future__ import annotations

from dataclasses import dataclass
from typing import List, Optional, Tuple

from app.config import get_settings
from app.constants import (
    detect_prompt_injection,
    normalize_allergen_list,
    paise_to_rupees,
)
from app.models import Dish, Restaurant, UserProfile


@dataclass(frozen=True)
class GuardrailViolation(Exception):
    code: str
    message: str
    details: dict | None = None

    def to_dict(self) -> dict:
        return {
            "error": self.code,
            "message": self.message,
            "details": self.details or {},
        }


def check_diet_compatibility(user_diet: str, dish: Dish) -> Tuple[bool, Optional[str]]:
    """Strictly enforce user dietary restrictions against a dish."""
    diet = (user_diet or "nonveg").strip().lower()
    veg_type = (dish.veg_type or "").strip().lower()

    if diet == "veg":
        if veg_type != "veg":
            return False, f"'{dish.name}' is classified as '{veg_type}', which violates your vegetarian diet preference."
    elif diet == "jain":
        if veg_type != "veg" or not dish.jain_friendly:
            return False, f"'{dish.name}' is not explicitly marked Jain-friendly and cannot be ordered on a Jain diet."
    elif diet == "eggetarian":
        if veg_type not in ("veg", "egg"):
            return False, f"'{dish.name}' is classified as '{veg_type}', which violates your eggetarian diet preference."
    elif diet == "nonveg":
        pass
    else:
        return False, f"Unrecognized dietary preference '{diet}'."

    return True, None


def check_allergen_safety(user_allergens: List[str], dish: Dish) -> Tuple[bool, Optional[str]]:
    """
    Strictly enforce user allergen restrictions.
    Conservative policy:
    - If user lists any allergen and dish allergen metadata is unknown/missing, reject.
    - If any normalized dish allergen matches any normalized user allergen, reject.
    - Defense-in-depth: veg_type == 'egg' is treated as containing 'egg'.
    """
    norm_user = normalize_allergen_list(user_allergens)
    if not norm_user:
        return True, None

    if not dish.allergen_info_known or dish.allergens is None:
        return False, (
            f"Allergen information for '{dish.name}' is unavailable or incomplete. "
            "For your safety, we cannot add it automatically given your allergen profile."
        )

    dish_allergens = set(normalize_allergen_list(dish.allergens))
    if (dish.veg_type or "").lower() == "egg":
        dish_allergens.add("egg")

    conflicts = sorted(set(norm_user) & dish_allergens)
    if conflicts:
        joined = ", ".join(conflicts)
        return False, f"'{dish.name}' contains allergen(s): {joined}, which conflicts with your allergy profile."

    return True, None


def evaluate_dish_safety(profile: UserProfile, dish: Dish) -> Tuple[bool, Optional[str]]:
    diet_ok, diet_msg = check_diet_compatibility(profile.diet, dish)
    if not diet_ok:
        return False, diet_msg
    alg_ok, alg_msg = check_allergen_safety(profile.allergens or [], dish)
    if not alg_ok:
        return False, alg_msg
    return True, None


def enforce_restaurant_open(restaurant: Restaurant) -> None:
    if not restaurant.is_open:
        raise GuardrailViolation(
            code="RESTAURANT_CLOSED",
            message=f"'{restaurant.name}' is currently closed ({restaurant.open_hours}) and cannot accept orders.",
            details={"restaurant_id": restaurant.id, "open_hours": restaurant.open_hours},
        )


def enforce_dish_available(dish: Dish, requested_qty: int) -> None:
    if not dish.is_available:
        raise GuardrailViolation(
            code="DISH_UNAVAILABLE",
            message=f"'{dish.name}' is currently unavailable.",
            details={"dish_id": dish.id},
        )
    if dish.stock_qty < requested_qty:
        raise GuardrailViolation(
            code="INSUFFICIENT_STOCK",
            message=f"Only {dish.stock_qty} unit(s) of '{dish.name}' are currently in stock.",
            details={"dish_id": dish.id, "available_stock": dish.stock_qty, "requested": requested_qty},
        )


def enforce_dish_safety(profile: UserProfile, dish: Dish) -> None:
    diet_ok, diet_msg = check_diet_compatibility(profile.diet, dish)
    if not diet_ok:
        raise GuardrailViolation(
            code="DIETARY_VIOLATION",
            message=diet_msg or "Dietary restriction violated.",
            details={"dish_id": dish.id, "user_diet": profile.diet, "dish_veg_type": dish.veg_type, "jain_friendly": dish.jain_friendly},
        )
    alg_ok, alg_msg = check_allergen_safety(profile.allergens or [], dish)
    if not alg_ok:
        raise GuardrailViolation(
            code="ALLERGEN_VIOLATION",
            message=alg_msg or "Allergen restriction violated.",
            details={"dish_id": dish.id, "user_allergens": profile.allergens, "dish_allergens": dish.allergens},
        )


def enforce_budget(
    profile: UserProfile,
    projected_total_paise: int,
    confirm_budget_override: bool = False,
) -> None:
    budget_paise = profile.default_budget_paise or 0
    if budget_paise > 0 and projected_total_paise > budget_paise and not confirm_budget_override:
        raise GuardrailViolation(
            code="BUDGET_EXCEEDED",
            message=(
                f"Projected order total (₹{paise_to_rupees(projected_total_paise):.2f}) exceeds "
                f"your budget of ₹{paise_to_rupees(budget_paise):.2f}. "
                "Please confirm explicitly if you would like to exceed your budget."
            ),
            details={
                "projected_total": paise_to_rupees(projected_total_paise),
                "budget": paise_to_rupees(budget_paise),
                "requires_budget_override": True,
            },
        )


def requires_high_value_ack(total_paise: int) -> bool:
    settings = get_settings()
    return total_paise > settings.high_value_confirm_threshold_rupees * 100


def wrap_untrusted_text(text: str) -> dict:
    """
    Preserve original dataset text for transparency while clearly isolating it as
    untrusted external data and flagging detected prompt-injection patterns.
    """
    flagged = detect_prompt_injection(text)
    return {
        "text": text,
        "untrusted_data": True,
        "injection_pattern_detected": flagged,
    }
