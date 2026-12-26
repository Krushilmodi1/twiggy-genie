from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Dict, List

from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.models import Order, Restaurant, UserPreference


def record_order_preferences(db: Session, order: Order, restaurant: Restaurant) -> None:
    """Update user-specific preference memory whenever an order is placed."""
    now = datetime.now(timezone.utc)

    def _upsert(pref_type: str, ref_id: str, label: str, inc: int = 1) -> None:
        pref = (
            db.query(UserPreference)
            .filter(
                UserPreference.user_id == order.user_id,
                UserPreference.pref_type == pref_type,
                UserPreference.ref_id == ref_id,
            )
            .first()
        )
        if pref:
            pref.count += inc
            pref.last_ordered_at = now
            pref.label = label
        else:
            db.add(
                UserPreference(
                    id=f"prf_{uuid.uuid4().hex[:16]}",
                    user_id=order.user_id,
                    pref_type=pref_type,
                    ref_id=ref_id,
                    label=label,
                    count=inc,
                    last_ordered_at=now,
                )
            )

    _upsert("restaurant", restaurant.id, restaurant.name)
    _upsert("cuisine", restaurant.cuisine.lower().replace(" ", "_"), restaurant.cuisine)
    for item in order.items:
        _upsert("dish", item.dish_id, item.dish_name, inc=item.quantity)


def get_user_preference_summary(db: Session, user_id: str, limit: int = 5) -> Dict[str, List[dict]]:
    rows = (
        db.query(UserPreference)
        .filter(UserPreference.user_id == user_id)
        .order_by(desc(UserPreference.count), desc(UserPreference.last_ordered_at))
        .all()
    )
    grouped: Dict[str, List[dict]] = {"restaurants": [], "dishes": [], "cuisines": []}
    for r in rows:
        bucket = {"restaurant": "restaurants", "dish": "dishes", "cuisine": "cuisines"}.get(r.pref_type)
        if bucket and len(grouped[bucket]) < limit:
            grouped[bucket].append(
                {
                    "id": r.ref_id,
                    "label": r.label,
                    "count": r.count,
                    "last_ordered_at": r.last_ordered_at.isoformat(),
                }
            )
    return grouped
