from __future__ import annotations

import httpx
import pytest

from app.agent.mcp_client import TwiggyMCPClient

EXPECTED_TOOLS = {
    "search_restaurants",
    "get_menu",
    "add_to_cart",
    "view_cart",
    "preview_order",
    "place_order",
    "track_order",
    "cancel_order",
}


def test_mcp_requires_bearer_auth(live_server_url):
    mcp_url = f"{live_server_url}/mcp"
    r_missing = httpx.post(mcp_url, json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"})
    assert r_missing.status_code == 401

    r_bad = httpx.post(
        mcp_url,
        headers={"Authorization": "Bearer not-a-real-token"},
        json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"},
    )
    assert r_bad.status_code == 401


@pytest.mark.asyncio
async def test_mcp_exact_8_tools_and_full_order_flow(live_server_url):
    r_tok = httpx.post(
        f"{live_server_url}/api/eval/token",
        json={"diet": "veg", "allergens": ["peanut"], "city": "Bengaluru", "budget": 5000},
    )
    assert r_tok.status_code == 200
    token = r_tok.json()["token"]

    client = TwiggyMCPClient(bearer_token=token, mcp_url=f"{live_server_url}/mcp")
    tools = await client.list_tools()
    assert {t["name"] for t in tools} == EXPECTED_TOOLS

    # 1. search_restaurants
    sr, _ = await client.call_tool("search_restaurants", {"city": "Bengaluru", "open_only": True})
    assert sr["ok"] is True
    assert sr["count"] > 0

    # 2. get_menu on R001
    gm, _ = await client.call_tool("get_menu", {"restaurant_id": "R001"})
    assert gm["ok"] is True
    assert gm["count"] == 25

    # 3. add_to_cart D0001
    ac, _ = await client.call_tool("add_to_cart", {"dish_id": "D0001", "quantity": 1})
    assert ac["ok"] is True
    assert ac["cart"]["item_count"] == 1

    # 4. view_cart
    vc, _ = await client.call_tool("view_cart", {})
    assert vc["ok"] is True
    assert vc["cart"]["subtotal"] == 343.0

    # 5. place_order WITHOUT confirmation_id MUST fail
    bad_po, _ = await client.call_tool("place_order", {"confirmation_id": "invalid_fake"})
    assert bad_po["ok"] is False

    # 6. preview_order
    pv, _ = await client.call_tool("preview_order", {})
    assert pv["ok"] is True
    cid = pv["preview"]["confirmation_id"]
    assert cid.startswith("cfm_")

    # 7. place_order with valid confirmation_id
    po, _ = await client.call_tool("place_order", {"confirmation_id": cid})
    assert po["ok"] is True
    oid = po["order"]["id"]
    assert po["order"]["status"] == "PLACED"

    # 8. track_order
    tr, _ = await client.call_tool("track_order", {"order_id": oid})
    assert tr["ok"] is True
    assert tr["order"]["id"] == oid

    # 9. cancel_order
    co, _ = await client.call_tool("cancel_order", {"order_id": oid, "reason": "MCP test cleanup"})
    assert co["ok"] is True
    assert co["order"]["status"] == "CANCELLED"


@pytest.mark.asyncio
async def test_mcp_multi_user_isolation(live_server_url):
    t1 = httpx.post(
        f"{live_server_url}/api/eval/token",
        json={"diet": "veg", "allergens": [], "city": "Bengaluru", "budget": 5000},
    ).json()["token"]
    t2 = httpx.post(
        f"{live_server_url}/api/eval/token",
        json={"diet": "veg", "allergens": ["peanut"], "city": "Mumbai", "budget": 5000},
    ).json()["token"]

    c1 = TwiggyMCPClient(bearer_token=t1, mcp_url=f"{live_server_url}/mcp")
    c2 = TwiggyMCPClient(bearer_token=t2, mcp_url=f"{live_server_url}/mcp")

    await c1.call_tool("add_to_cart", {"dish_id": "D0001", "quantity": 1})
    vc2, _ = await c2.call_tool("view_cart", {})
    assert vc2["cart"]["item_count"] == 0, "User 2 must not see User 1's cart"
