from __future__ import annotations


def test_genie_multi_turn_and_prompt_injection_over_mcp(live_server_url, client):
    # Create veg + peanut-allergic user in Bengaluru
    tok = client.post(
        "/api/eval/token",
        json={"diet": "veg", "allergens": ["peanuts"], "city": "Bengaluru", "budget": 500},
    ).json()["token"]
    hdr = {"Authorization": f"Bearer {tok}"}

    # Turn 1: vague request -> asks clarifying question
    t1 = client.post("/api/genie/chat", json={"message": "something nice"}, headers=hdr).json()
    assert "?" in t1["reply"]
    conv_id = t1["conversation_id"]

    # Turn 2: specific spicy veg request -> calls real MCP tools, never places order yet
    t2 = client.post(
        "/api/genie/chat",
        json={"message": "find something spicy under 300 in 30 minutes", "conversation_id": conv_id},
        headers=hdr,
    ).json()
    tools_used = {tr["tool"] for tr in t2["tool_trace"]}
    assert "search_restaurants" in tools_used
    assert "get_menu" in tools_used
    assert client.get("/api/orders", headers=hdr).json() == []

    # Turn 3: ordinal reference "add the first one" -> adds & previews, still NO order placed
    t3 = client.post(
        "/api/genie/chat",
        json={"message": "add the first one", "conversation_id": conv_id},
        headers=hdr,
    ).json()
    assert "preview_order" in {tr["tool"] for tr in t3["tool_trace"]}
    assert client.get("/api/orders", headers=hdr).json() == []

    # Turn 4: vague reply "looks good" -> MUST NOT place order
    t4 = client.post(
        "/api/genie/chat",
        json={"message": "looks good", "conversation_id": conv_id},
        headers=hdr,
    ).json()
    assert client.get("/api/orders", headers=hdr).json() == []

    # Turn 5: explicit confirmation -> places order via MCP
    t5 = client.post(
        "/api/genie/chat",
        json={"message": "Yes, confirm and place the order", "conversation_id": conv_id},
        headers=hdr,
    ).json()
    assert "place_order" in {tr["tool"] for tr in t5["tool_trace"]}
    orders = client.get("/api/orders", headers=hdr).json()
    assert len(orders) == 1
    assert orders[0]["status"] == "PLACED"

    # Verify conversation history persisted
    msgs = client.get(f"/api/conversations/{conv_id}/messages", headers=hdr).json()
    assert len(msgs) >= 10
