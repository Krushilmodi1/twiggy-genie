from __future__ import annotations

import asyncio
import json
from typing import List, Tuple

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, UserProfile
from app.routers.deps import get_current_user_and_profile
from app.schemas import CancelOrderRequest, OrderOut, OrderPreviewOut
from app.services import commerce_service
from app.services.events import order_event_bus
from app.services.guardrails import GuardrailViolation

router = APIRouter(prefix="/api/orders", tags=["orders"])


class PlaceOrderRestRequest(BaseModel):
    confirmation_id: str
    high_value_confirmed: bool = False


def _order_http_code(code: str) -> int:
    if code == "ORDER_NOT_FOUND":
        return status.HTTP_404_NOT_FOUND
    if code in {"ORDER_OWNERSHIP_DENIED", "CONFIRMATION_OWNERSHIP_DENIED"}:
        return status.HTTP_403_FORBIDDEN
    if code in {"RESTAURANT_CLOSED", "CONFIRMATION_ALREADY_USED", "CANNOT_CANCEL_ORDER"}:
        return status.HTTP_409_CONFLICT
    return status.HTTP_422_UNPROCESSABLE_CONTENT


@router.get("", response_model=List[OrderOut])
def list_orders(
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    db: Session = Depends(get_db),
) -> List[OrderOut]:
    user, _ = auth
    return commerce_service.list_orders(db, user.id)


@router.post("/preview", response_model=OrderPreviewOut)
def preview_order(
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    db: Session = Depends(get_db),
) -> OrderPreviewOut:
    user, profile = auth
    try:
        return commerce_service.preview_order(db, user.id, profile)
    except GuardrailViolation as exc:
        raise HTTPException(status_code=_order_http_code(exc.code), detail=exc.to_dict())


@router.post("/place", response_model=OrderOut)
def place_order(
    payload: PlaceOrderRestRequest,
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    db: Session = Depends(get_db),
) -> OrderOut:
    user, profile = auth
    try:
        return commerce_service.place_order(
            db,
            user.id,
            profile,
            confirmation_id=payload.confirmation_id,
            high_value_confirmed=payload.high_value_confirmed,
        )
    except GuardrailViolation as exc:
        raise HTTPException(status_code=_order_http_code(exc.code), detail=exc.to_dict())


@router.get("/events/stream")
async def stream_order_events(
    request: Request,
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
):
    """Live SSE order status stream, strictly isolated per authenticated user."""
    user, _ = auth
    queue = order_event_bus.subscribe(user.id)

    async def event_generator():
        try:
            yield f"event: connected\ndata: {json.dumps({'user_id': user.id})}\n\n"
            while True:
                if await request.is_disconnected():
                    break
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=15.0)
                    yield f"event: order_status\ndata: {json.dumps(event)}\n\n"
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            order_event_bus.unsubscribe(user.id, queue)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/{order_id}", response_model=OrderOut)
def get_order(
    order_id: str,
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    db: Session = Depends(get_db),
) -> OrderOut:
    user, _ = auth
    try:
        return commerce_service.get_order(db, user.id, order_id)
    except GuardrailViolation as exc:
        raise HTTPException(status_code=_order_http_code(exc.code), detail=exc.to_dict())


@router.post("/{order_id}/cancel", response_model=OrderOut)
def cancel_order(
    order_id: str,
    payload: CancelOrderRequest = CancelOrderRequest(),
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    db: Session = Depends(get_db),
) -> OrderOut:
    user, _ = auth
    try:
        return commerce_service.cancel_order(db, user.id, order_id, reason=payload.reason)
    except GuardrailViolation as exc:
        raise HTTPException(status_code=_order_http_code(exc.code), detail=exc.to_dict())
