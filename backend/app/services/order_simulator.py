from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.config import get_settings
from app.constants import PROGRESSION_NEXT_STATUS
from app.database import SessionLocal
from app.models import Order
from app.services.commerce_service import transition_order_status
from app.services.events import order_event_bus

logger = logging.getLogger(__name__)

STATUS_MESSAGES = {
    "ACCEPTED": "Your order has been accepted by the restaurant.",
    "PREPARING": "Your food is being prepared.",
    "OUT_FOR_DELIVERY": "Your order is out for delivery.",
    "DELIVERED": "Your order has been delivered. Enjoy your meal!",
}


def _ensure_aware(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def advance_due_orders(db: Session, interval_seconds: int) -> int:
    """
    Advance all active (non-DELIVERED, non-CANCELLED) orders whose last update
    is older than `interval_seconds`. Returns number of transitioned orders.
    """
    now = datetime.now(timezone.utc)
    active_orders = (
        db.query(Order)
        .filter(Order.status.in_(["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY"]))
        .all()
    )
    advanced = 0
    for order in active_orders:
        elapsed = (now - _ensure_aware(order.updated_at)).total_seconds()
        if elapsed < interval_seconds:
            continue
        next_status = PROGRESSION_NEXT_STATUS.get(order.status)
        if not next_status:
            continue
        msg = STATUS_MESSAGES.get(next_status, f"Order moved to {next_status}.")
        transition_order_status(db, order, next_status, note=msg)
        db.commit()
        advanced += 1
        order_event_bus.publish_sync(
            order.user_id,
            {
                "order_id": order.id,
                "status": next_status,
                "message": msg,
                "timestamp": now.isoformat(),
            },
        )
    return advanced


async def run_order_simulator(stop_event: asyncio.Event) -> None:
    """Background loop independent of browser sessions."""
    settings = get_settings()
    interval = max(2, int(settings.simulator_interval_seconds))
    logger.info("Order simulator started (step interval=%ss)", interval)
    while not stop_event.is_set():
        try:
            with SessionLocal() as db:
                count = advance_due_orders(db, interval_seconds=interval)
                if count:
                    logger.info("Order simulator advanced %d order(s)", count)
        except Exception as exc:
            logger.exception("Order simulator tick error: %s", exc)
        try:
            await asyncio.wait_for(stop_event.wait(), timeout=min(5.0, float(interval)))
        except asyncio.TimeoutError:
            continue
    logger.info("Order simulator stopped")
