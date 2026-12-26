from __future__ import annotations

import uuid


def test_register_login_me_logout(client):
    email = f"test-{uuid.uuid4().hex[:8]}@twiggy.dev"
    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Priya Patel",
            "email": email,
            "password": "securepassword123",
            "city": "Mumbai",
            "address": "Bandra West",
            "diet": "veg",
            "allergens": ["peanuts", "tree nuts"],
            "default_budget": 600,
        },
    )
    assert reg.status_code == 201, reg.text
    data = reg.json()
    token = data["token"]
    assert data["user"]["diet"] == "veg"
    # Normalized canonical allergen names
    assert set(data["user"]["allergens"]) == {"peanut", "tree_nut"}

    # Duplicate email rejected
    dup = client.post(
        "/api/auth/register",
        json={"name": "Dup", "email": email, "password": "securepassword123"},
    )
    assert dup.status_code == 409

    # Invalid password rejected
    bad_login = client.post("/api/auth/login", json={"email": email, "password": "wrong"})
    assert bad_login.status_code == 401

    # Valid login works
    good_login = client.post("/api/auth/login", json={"email": email, "password": "securepassword123"})
    assert good_login.status_code == 200
    assert good_login.json()["token"]

    # /me with bearer token works
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == email

    # Logout revokes token
    lo = client.post("/api/auth/logout", headers={"Authorization": f"Bearer {token}"})
    assert lo.status_code == 200
    me_after = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_after.status_code == 401


def test_eval_token_exact_contract_and_isolation(client):
    r1 = client.post(
        "/api/eval/token",
        json={"diet": "veg", "allergens": ["peanuts"], "city": "Ahmedabad", "budget": 500},
    )
    assert r1.status_code == 200
    body1 = r1.json()
    assert list(body1.keys()) == ["token"]
    t1 = body1["token"]

    r2 = client.post(
        "/api/eval/token",
        json={"diet": "jain", "allergens": ["dairy"], "city": "Bengaluru", "budget": 800},
    )
    assert r2.status_code == 200
    t2 = r2.json()["token"]

    assert t1 != t2
    me1 = client.get("/api/auth/me", headers={"Authorization": f"Bearer {t1}"}).json()
    me2 = client.get("/api/auth/me", headers={"Authorization": f"Bearer {t2}"}).json()
    assert me1["user_id"] != me2["user_id"]
    assert me1["diet"] == "veg" and me1["allergens"] == ["peanut"] and me1["city"] == "Ahmedabad"
    assert me2["diet"] == "jain" and me2["allergens"] == ["dairy"] and me2["city"] == "Bengaluru"


def test_eval_token_rejects_invalid_diet(client):
    r = client.post(
        "/api/eval/token",
        json={"diet": "vegan_invalid", "allergens": [], "city": "Delhi", "budget": 500},
    )
    assert r.status_code == 422
