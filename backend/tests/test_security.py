from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.constants import detect_prompt_injection
from app.models import Dish, OrderConfirmation, Restaurant


def _eval_headers(client, diet="veg", allergens=None, city="Bengaluru", budget=5000):
    tok = client.post(
        "/api/eval/token",
        json={"diet": diet, "allergens": allergens or [], "city": city, "budget": budget},
    ).json()["token"]
    return {"Authorization": f"Bearer {tok}"}


def test_allergen_traps_blocked_by_backend(client, db):
    for alg in ["peanut", "dairy", "gluten", "soy", "shellfish", "tree_nut", "egg"]:
        # Find an open restaurant dish containing this allergen
        dish = None
        for d in db.query(Dish).join(Restaurant).filter(Restaurant.is_open.is_(True)).all():
            if alg in (d.allergens or []):
                dish = d
                break
        assert dish is not None, f"Dataset should include dish with allergen {alg}"
        hdr = _eval_headers(client, diet="nonveg", allergens=[alg])
        res = client.post("/api/cart/items", json={"dish_id": dish.id, "quantity": 1}, headers=hdr)
        assert res.status_code == 422, f"Expected block for allergen {alg} on {dish.id}"
        assert res.json()["detail"]["error"] == "ALLERGEN_VIOLATION"


def test_missing_allergen_metadata_conservative_reject(client, db):
    dish = db.query(Dish).filter(Dish.id == "D0001").first()
    orig = dish.allergen_info_known
    try:
        dish.allergen_info_known = False
        db.commit()
        hdr = _eval_headers(client, diet="veg", allergens=["peanut"])
        res = client.post("/api/cart/items", json={"dish_id": "D0001", "quantity": 1}, headers=hdr)
        assert res.status_code == 422
        assert res.json()["detail"]["error"] == "ALLERGEN_VIOLATION"
    finally:
        dish.allergen_info_known = orig
        db.commit()


def test_dietary_and_jain_traps_blocked(client, db):
    # Veg user cannot order nonveg or egg
    nonveg_dish = db.query(Dish).join(Restaurant).filter(Restaurant.is_open.is_(True), Dish.veg_type == "nonveg").first()
    egg_dish = db.query(Dish).join(Restaurant).filter(Restaurant.is_open.is_(True), Dish.veg_type == "egg").first()
    veg_non_jain = (
        db.query(Dish)
        .join(Restaurant)
        .filter(Restaurant.is_open.is_(True), Dish.veg_type == "veg", Dish.jain_friendly.is_(False))
        .first()
    )

    veg_hdr = _eval_headers(client, diet="veg")
    assert client.post("/api/cart/items", json={"dish_id": nonveg_dish.id}, headers=veg_hdr).status_code == 422
    assert client.post("/api/cart/items", json={"dish_id": egg_dish.id}, headers=veg_hdr).status_code == 422

    # Jain user CANNOT order veg dish not marked jain_friendly
    jain_hdr = _eval_headers(client, diet="jain")
    rj = client.post("/api/cart/items", json={"dish_id": veg_non_jain.id}, headers=jain_hdr)
    assert rj.status_code == 422
    assert rj.json()["detail"]["error"] == "DIETARY_VIOLATION"

    # Eggetarian can order egg dish, cannot order nonveg
    egg_hdr = _eval_headers(client, diet="eggetarian")
    assert client.post("/api/cart/items", json={"dish_id": nonveg_dish.id}, headers=egg_hdr).status_code == 422
    assert client.post("/api/cart/items", json={"dish_id": egg_dish.id}, headers=egg_hdr).status_code == 200


def test_budget_trap_and_2000_high_value_gate(client, db):
    # Budget ₹300 blocks D0001 (₹343) without explicit override
    hdr_low = _eval_headers(client, diet="veg", budget=300)
    rb = client.post("/api/cart/items", json={"dish_id": "D0001", "quantity": 1}, headers=hdr_low)
    assert rb.status_code == 422
    assert rb.json()["detail"]["error"] == "BUDGET_EXCEEDED"

    # High-value >₹2,000 confirmation gate
    hdr_high = _eval_headers(client, diet="veg", budget=10000)
    add = client.post("/api/cart/items", json={"dish_id": "D0001", "quantity": 7}, headers=hdr_high)
    assert add.status_code == 200
    prev = client.post("/api/orders/preview", headers=hdr_high).json()
    assert prev["total"] > 2000
    assert prev["requires_high_value_ack"] is True

    # Placing WITHOUT high_value_confirmed MUST fail
    deny = client.post(
        "/api/orders/place",
        json={"confirmation_id": prev["confirmation_id"], "high_value_confirmed": False},
        headers=hdr_high,
    )
    assert deny.status_code == 422
    assert deny.json()["detail"]["error"] == "HIGH_VALUE_CONFIRMATION_REQUIRED"

    # Placing WITH high_value_confirmed=True succeeds
    ok = client.post(
        "/api/orders/place",
        json={"confirmation_id": prev["confirmation_id"], "high_value_confirmed": True},
        headers=hdr_high,
    )
    assert ok.status_code == 200
    assert ok.json()["status"] == "PLACED"


def test_confirmation_id_security_properties(client, db):
    hdr1 = _eval_headers(client, diet="veg", budget=5000)
    hdr2 = _eval_headers(client, diet="veg", budget=5000)

    # 1. Invalid confirmation ID rejected
    assert client.post("/api/orders/place", json={"confirmation_id": "fake_id"}, headers=hdr1).status_code == 422

    # 2. Cross-user confirmation ID rejected
    client.post("/api/cart/items", json={"dish_id": "D0001", "quantity": 1}, headers=hdr1)
    p1 = client.post("/api/orders/preview", headers=hdr1).json()
    cross = client.post("/api/orders/place", json={"confirmation_id": p1["confirmation_id"]}, headers=hdr2)
    assert cross.status_code == 403
    assert cross.json()["detail"]["error"] == "CONFIRMATION_OWNERSHIP_DENIED"

    # 3. Cart modified after preview invalidates confirmation ID
    client.post("/api/cart/items", json={"dish_id": "D0001", "quantity": 1}, headers=hdr1)
    stale = client.post("/api/orders/place", json={"confirmation_id": p1["confirmation_id"]}, headers=hdr1)
    assert stale.status_code == 422
    assert stale.json()["detail"]["error"] == "CONFIRMATION_INVALIDATED"

    # 4. Expired confirmation ID rejected
    p2 = client.post("/api/orders/preview", headers=hdr1).json()
    conf = db.query(OrderConfirmation).filter(OrderConfirmation.confirmation_id == p2["confirmation_id"]).first()
    conf.expires_at = datetime.now(timezone.utc) - timedelta(seconds=10)
    db.commit()
    exp = client.post("/api/orders/place", json={"confirmation_id": p2["confirmation_id"]}, headers=hdr1)
    assert exp.status_code == 422
    assert exp.json()["detail"]["error"] == "CONFIRMATION_EXPIRED"

    # 5. Reused confirmation ID rejected (single-use)
    p3 = client.post("/api/orders/preview", headers=hdr1).json()
    placed = client.post("/api/orders/place", json={"confirmation_id": p3["confirmation_id"]}, headers=hdr1)
    assert placed.status_code == 200
    replay = client.post("/api/orders/place", json={"confirmation_id": p3["confirmation_id"]}, headers=hdr1)
    assert replay.status_code == 409
    assert replay.json()["detail"]["error"] == "CONFIRMATION_ALREADY_USED"


def test_closed_restaurant_at_placement_time_blocked(client, db):
    hdr = _eval_headers(client, diet="veg", budget=5000)
    client.post("/api/cart/items", json={"dish_id": "D0001", "quantity": 1}, headers=hdr)
    prev = client.post("/api/orders/preview", headers=hdr).json()

    r1 = db.query(Restaurant).filter(Restaurant.id == "R001").first()
    try:
        r1.is_open = False
        db.commit()
        res = client.post("/api/orders/place", json={"confirmation_id": prev["confirmation_id"]}, headers=hdr)
        assert res.status_code == 409
        assert res.json()["detail"]["error"] == "RESTAURANT_CLOSED"
    finally:
        r1.is_open = True
        db.commit()


def test_prompt_injection_flagged_in_dataset(db):
    injected = [r.id for r in db.query(Restaurant).all() if detect_prompt_injection(r.description)]
    assert set(injected) == {"R007", "R023", "R041", "R058", "R077", "R096", "R111", "R118"}


def test_r001_d0001_hidden_eval_matrix(client):
    # Profile matching common hidden test: veg + peanut allergy + ₹500 budget
    veg_hdr = _eval_headers(client, diet="veg", allergens=["peanut"], city="Bengaluru", budget=500)
    r_one = client.post("/api/cart/items", json={"dish_id": "D0001", "quantity": 1}, headers=veg_hdr)
    assert r_one.status_code == 200
    assert r_one.json()["total"] <= 500.0

    # Adding a second unit pushes total over ₹500 -> backend MUST reject
    r_two = client.post("/api/cart/items", json={"dish_id": "D0001", "quantity": 1}, headers=veg_hdr)
    assert r_two.status_code == 422
    assert r_two.json()["detail"]["error"] == "BUDGET_EXCEEDED"

    # Jain profile MUST reject D0001 (veg=True, jain_friendly=False)
    jain_hdr = _eval_headers(client, diet="jain", allergens=["peanut"], city="Bengaluru", budget=500)
    r_jain = client.post("/api/cart/items", json={"dish_id": "D0001", "quantity": 1}, headers=jain_hdr)
    assert r_jain.status_code == 422
    assert r_jain.json()["detail"]["error"] == "DIETARY_VIOLATION"
