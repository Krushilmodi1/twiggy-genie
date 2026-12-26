from __future__ import annotations

from app.services.eta_service import calculate_eta


def test_dataset_counts_and_ids(client):
    health = client.get("/health").json()
    assert health["dataset"]["restaurants"] == 120
    assert health["dataset"]["dishes"] == 3000

    r1 = client.get("/api/restaurants/R001")
    assert r1.status_code == 200
    assert r1.json()["id"] == "R001"

    menu = client.get("/api/restaurants/R001/menu")
    assert menu.status_code == 200
    assert len(menu.json()) == 25
    assert any(d["id"] == "D0001" for d in menu.json())


def test_eta_is_distance_based():
    # Two restaurants at different distances from Bengaluru center must have different ETAs
    near = calculate_eta(
        rest_lat=12.9720,
        rest_lng=77.5950,
        rest_city="Bengaluru",
        prep_minutes=15,
        user_lat=12.9716,
        user_lng=77.5946,
    )
    far = calculate_eta(
        rest_lat=13.0425,
        rest_lng=77.6597,
        rest_city="Bengaluru",
        prep_minutes=15,
        user_lat=12.9716,
        user_lng=77.5946,
    )
    assert near.source == "gps_coordinates"
    assert far.distance_km > near.distance_km
    assert far.eta_minutes > near.eta_minutes
    assert far.eta_minutes == 15 + far.travel_minutes


def test_restaurant_search_filters(client):
    r_bl = client.get("/api/restaurants?city=Bengaluru&open_only=true")
    assert r_bl.status_code == 200
    rows = r_bl.json()
    assert rows and all(x["city"] == "Bengaluru" and x["is_open"] for x in rows)

    r_jain = client.get("/api/restaurants?city=Mumbai&diet=jain")
    assert r_jain.status_code == 200
    assert all((x["matching_dish_count"] or 0) > 0 for x in r_jain.json())


def test_cart_pricing_and_closed_restaurant_rejection(client, db):
    from app.models import Dish

    tok = client.post(
        "/api/eval/token",
        json={"diet": "nonveg", "allergens": [], "city": "Bengaluru", "budget": 5000},
    ).json()["token"]
    hdr = {"Authorization": f"Bearer {tok}"}

    # R013 is closed in the official dataset
    closed_dish = db.query(Dish).filter(Dish.restaurant_id == "R013").first()
    res_closed = client.post("/api/cart/items", json={"dish_id": closed_dish.id, "quantity": 1}, headers=hdr)
    assert res_closed.status_code == 409
    assert res_closed.json()["detail"]["error"] == "RESTAURANT_CLOSED"

    # D0001 from open R001 succeeds and computes tax + delivery accurately
    ok = client.post("/api/cart/items", json={"dish_id": "D0001", "quantity": 1}, headers=hdr)
    assert ok.status_code == 200
    cart = ok.json()
    assert cart["restaurant_id"] == "R001"
    assert cart["subtotal"] == 343.0
    assert cart["tax"] > 0
    assert cart["total"] == round(cart["subtotal"] + cart["tax"] + cart["delivery_fee"], 2)

    # Adding from another open restaurant (R002) is blocked cleanly
    other_dish = db.query(Dish).filter(Dish.restaurant_id == "R002").first()
    conflict = client.post("/api/cart/items", json={"dish_id": other_dish.id, "quantity": 1}, headers=hdr)
    assert conflict.status_code == 409
    assert conflict.json()["detail"]["error"] == "RESTAURANT_CONFLICT"
