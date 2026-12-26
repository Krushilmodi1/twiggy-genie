from __future__ import annotations

from typing import List, Optional, Tuple

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, UserProfile
from app.routers.deps import get_optional_user_and_profile
from app.schemas import DishOut, RestaurantOut
from app.services import commerce_service
from app.services.guardrails import GuardrailViolation

router = APIRouter(prefix="/api/restaurants", tags=["restaurants"])


@router.get("", response_model=List[RestaurantOut])
def list_restaurants(
    city: Optional[str] = Query(default=None),
    cuisine: Optional[str] = Query(default=None),
    diet: Optional[str] = Query(default=None),
    max_budget: Optional[float] = Query(default=None, ge=0),
    min_rating: Optional[float] = Query(default=None, ge=0, le=5),
    max_eta_minutes: Optional[int] = Query(default=None, ge=1),
    min_spice: Optional[int] = Query(default=None, ge=0, le=5),
    max_spice: Optional[int] = Query(default=None, ge=0, le=5),
    q: Optional[str] = Query(default=None),
    open_only: bool = Query(default=False),
    limit: int = Query(default=50, ge=1, le=120),
    auth: Optional[Tuple[User, UserProfile]] = Depends(get_optional_user_and_profile),
    db: Session = Depends(get_db),
) -> List[RestaurantOut]:
    profile = auth[1] if auth else None
    # Note: for public browsing when user explicitly passes no city, don't force hidden filtering unless authenticated
    return commerce_service.search_restaurants(
        db,
        profile=profile,
        city=city,
        cuisine=cuisine,
        diet=diet,
        max_budget=max_budget,
        min_rating=min_rating,
        max_eta_minutes=max_eta_minutes,
        min_spice=min_spice,
        max_spice=max_spice,
        keyword=q,
        open_only=open_only,
        limit=limit,
    )


@router.get("/{restaurant_id}", response_model=RestaurantOut)
def get_restaurant(
    restaurant_id: str,
    auth: Optional[Tuple[User, UserProfile]] = Depends(get_optional_user_and_profile),
    db: Session = Depends(get_db),
) -> RestaurantOut:
    profile = auth[1] if auth else None
    rest = commerce_service.get_restaurant(db, restaurant_id, profile=profile)
    if not rest:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"error": "RESTAURANT_NOT_FOUND", "message": f"Restaurant '{restaurant_id}' not found."})
    return rest


@router.get("/{restaurant_id}/menu", response_model=List[DishOut])
def get_restaurant_menu(
    restaurant_id: str,
    diet: Optional[str] = Query(default=None),
    min_price: Optional[float] = Query(default=None, ge=0),
    max_price: Optional[float] = Query(default=None, ge=0),
    min_spice: Optional[int] = Query(default=None, ge=0, le=5),
    max_spice: Optional[int] = Query(default=None, ge=0, le=5),
    only_safe: bool = Query(default=False),
    auth: Optional[Tuple[User, UserProfile]] = Depends(get_optional_user_and_profile),
    db: Session = Depends(get_db),
) -> List[DishOut]:
    profile = auth[1] if auth else None
    try:
        _, dishes = commerce_service.get_menu(
            db,
            restaurant_id,
            profile=profile,
            diet=diet,
            min_price=min_price,
            max_price=max_price,
            min_spice=min_spice,
            max_spice=max_spice,
            only_safe_for_user=only_safe,
        )
        return dishes
    except GuardrailViolation as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=exc.to_dict())
