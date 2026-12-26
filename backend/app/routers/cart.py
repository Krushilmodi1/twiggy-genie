from __future__ import annotations

from typing import Tuple

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, UserProfile
from app.routers.deps import get_current_user_and_profile
from app.schemas import AddCartItemRequest, CartOut, UpdateCartItemRequest
from app.services import commerce_service
from app.services.guardrails import GuardrailViolation

router = APIRouter(prefix="/api/cart", tags=["cart"])


def _violation_status(code: str) -> int:
    if code in {"DISH_NOT_FOUND", "RESTAURANT_NOT_FOUND", "CART_ITEM_NOT_FOUND"}:
        return status.HTTP_404_NOT_FOUND
    if code in {"RESTAURANT_CLOSED", "RESTAURANT_CONFLICT", "INSUFFICIENT_STOCK", "DISH_UNAVAILABLE"}:
        return status.HTTP_409_CONFLICT
    return status.HTTP_422_UNPROCESSABLE_CONTENT


@router.get("", response_model=CartOut)
def get_cart(
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    db: Session = Depends(get_db),
) -> CartOut:
    user, profile = auth
    return commerce_service.view_cart(db, user.id, profile)


@router.post("/items", response_model=CartOut)
def add_item(
    payload: AddCartItemRequest,
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    db: Session = Depends(get_db),
) -> CartOut:
    user, profile = auth
    try:
        return commerce_service.add_to_cart(
            db,
            user.id,
            profile,
            dish_id=payload.dish_id,
            quantity=payload.quantity,
            confirm_budget_override=payload.confirm_budget_override,
        )
    except GuardrailViolation as exc:
        raise HTTPException(status_code=_violation_status(exc.code), detail=exc.to_dict())


@router.patch("/items/{item_id}", response_model=CartOut)
def update_item(
    item_id: str,
    payload: UpdateCartItemRequest,
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    db: Session = Depends(get_db),
) -> CartOut:
    user, profile = auth
    try:
        return commerce_service.update_cart_item(
            db,
            user.id,
            profile,
            item_id=item_id,
            quantity=payload.quantity,
            confirm_budget_override=payload.confirm_budget_override,
        )
    except GuardrailViolation as exc:
        raise HTTPException(status_code=_violation_status(exc.code), detail=exc.to_dict())


@router.delete("/items/{item_id}", response_model=CartOut)
def delete_item(
    item_id: str,
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    db: Session = Depends(get_db),
) -> CartOut:
    user, profile = auth
    try:
        return commerce_service.remove_cart_item(db, user.id, profile, item_id=item_id)
    except GuardrailViolation as exc:
        raise HTTPException(status_code=_violation_status(exc.code), detail=exc.to_dict())


@router.delete("", response_model=CartOut)
def clear(
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    db: Session = Depends(get_db),
) -> CartOut:
    user, profile = auth
    return commerce_service.clear_cart(db, user.id, profile)
