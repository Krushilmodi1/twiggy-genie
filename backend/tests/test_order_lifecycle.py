from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest

from app.models import Order
from app.services.commerce_service import transition_order_status
from app.services.guardrails import GuardrailViolation
from app.services.order_simulator import advance_due_orders


def _place_test_order(client):
    tok = client.post(
        "/api/eval/token",
        json={"diet": "veg", "allergens": [], "city": "Bengaluru", "budget": 5000},
    ).json()["token"]
    hdr = {"Authorization": f"Bearer {tok}"}
    assert client.post("/api/cart/items", json={"dish_id": "D0001", "quantity": 1}, headers=hdr).status_code == 200
    prev = client.post("/api/orders/preview", headers=hdr).json()
    order = client.post("/api/orders/place", json={"confirmation_id": prev["confirmation_id"]}, headers=hdr).json()
    return hdr, order


def test_full_lifecycle_progression_and_invalid_transitions(client, db):
    hdr, order = _place_test_order(client)
    oid = order["id"]
    assert order["status"] == "PLACED"

    # Invalid jump PLACED -> DELIVERED blocked
    rec = db.query(Order).filter(Order.id == oid).first()
    with pytest.raises(GuardrailViolation) as exc:
        transition_order_status(db, rec, "DELIVERED")
    assert exc.value.code == "INVALID_STATUS_TRANSITION"

    # Simulator advances step by step
    for expected in ["ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"]:
        rec = db.query(Order).filter(Order.id == oid).first()
        rec.updated_at = datetime.now(timezone.utc) - timedelta(seconds=60)
        db.commit()
        advance_due_orders(db, interval_seconds=10)
        fetched = client.get(f"/api/orders/{oid}", headers=hdr).json()
        assert fetched["status"] == expected

    # Cannot cancel delivered order
    cancel = client.post(f"/api/orders/{oid}/cancel", headers=hdr)
    assert cancel.status_code == 409


def test_cancellation_stops_simulator_and_user_isolation(client, db):
    hdr1, order = _place_test_order(client)
    hdr2 = {"Authorization": f"Bearer {client.post('/api/eval/token', json={'diet':'veg','allergens':[],'city':'Bengaluru','budget':500}).json()['token']}"}
    oid = order["id"]

    # Another user cannot read or cancel user 1's order
    assert client.get(f"/api/orders/{oid}", headers=hdr2).status_code == 403
    assert client.post(f"/api/orders/{oid}/cancel", headers=hdr2).status_code == 403

    # Owner cancels while PLACED
    c = client.post(f"/api/orders/{oid}/cancel", json={"reason": "Changed mind"}, headers=hdr1)
    assert c.status_code == 200
    assert c.json()["status"] == "CANCELLED"

    # Simulator does NOT advance cancelled order
    rec = db.query(Order).filter(Order.id == oid).first()
    rec.updated_at = datetime.now(timezone.utc) - timedelta(seconds=60)
    db.commit()
    advance_due_orders(db, interval_seconds=10)
    assert client.get(f"/api/orders/{oid}", headers=hdr1).json()["status"] == "CANCELLED"
