from __future__ import annotations

import os
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest

from app.agent.llm_agent import run_gemini_agent, sanitize_mcp_schema_for_gemini
from app.agent.mcp_client import TwiggyMCPClient
from app.config import get_settings


def test_gemini_refuses_silent_fallback_when_key_missing(client):
    prev_provider = os.environ.get("GENIE_PROVIDER")
    prev_key = os.environ.get("GEMINI_API_KEY")
    try:
        os.environ["GENIE_PROVIDER"] = "gemini"
        os.environ["GEMINI_API_KEY"] = ""
        get_settings.cache_clear()

        health = client.get("/health").json()
        assert health["requested_provider"] == "gemini"
        assert health["live_llm_active"] is False
        assert health["active_model"] is None

        tok = client.post(
            "/api/eval/token",
            json={"diet": "veg", "allergens": [], "city": "Bengaluru", "budget": 500},
        ).json()["token"]
        res = client.post(
            "/api/genie/chat",
            json={"message": "find spicy veg food"},
            headers={"Authorization": f"Bearer {tok}"},
        )
        assert res.status_code == 503
        assert res.json()["detail"]["error"] == "LLM_NOT_CONFIGURED"
    finally:
        if prev_provider is None:
            os.environ.pop("GENIE_PROVIDER", None)
        else:
            os.environ["GENIE_PROVIDER"] = prev_provider
        if prev_key is None:
            os.environ.pop("GEMINI_API_KEY", None)
        else:
            os.environ["GEMINI_API_KEY"] = prev_key
        get_settings.cache_clear()


@pytest.mark.asyncio
async def test_gemini_discovers_all_8_mcp_tools_and_invokes_via_live_mcp(live_server_url, client):
    """
    Protocol-level integration test for run_gemini_agent:
    - Discovers ALL 8 real tools from live Streamable HTTP /mcp
    - Sanitizes every MCP JSON Schema for Gemini FunctionDeclaration
    - Executes a real MCP tool call (get_menu on R001) when Gemini emits a function_call
    - Verifies live_llm_active=True, token tracking, and cost calculation.
    (Note: Gemini HTTP completion itself is mocked here because GEMINI_API_KEY is unset.)
    """
    from google.genai import types

    tok = client.post(
        "/api/eval/token",
        json={"diet": "veg", "allergens": ["peanut"], "city": "Bengaluru", "budget": 500},
    ).json()["token"]
    mcp_client = TwiggyMCPClient(bearer_token=tok, mcp_url=f"{live_server_url}/mcp")

    # Verify all 8 schemas pass sanitization & FunctionDeclaration validation
    tools_meta = await mcp_client.list_tools()
    assert len(tools_meta) == 8
    for t in tools_meta:
        clean = sanitize_mcp_schema_for_gemini(t["input_schema"])
        # No residual anyOf null unions that break older Gemini validators
        for pdef in clean["properties"].values():
            assert "anyOf" not in pdef
        fd = types.FunctionDeclaration(
            name=t["name"],
            description=t["description"],
            parameters_json_schema=clean,
        )
        assert fd.name == t["name"]

    # Mock Gemini returning one function_call (get_menu R001) then final text
    call_1 = SimpleNamespace(
        usage_metadata=SimpleNamespace(prompt_token_count=200, candidates_token_count=30),
        candidates=[
            SimpleNamespace(
                content=types.Content(
                    role="model",
                    parts=[types.Part.from_function_call(name="get_menu", args={"restaurant_id": "R001"})],
                )
            )
        ],
    )
    call_2 = SimpleNamespace(
        usage_metadata=SimpleNamespace(prompt_token_count=400, candidates_token_count=80),
        candidates=[
            SimpleNamespace(
                content=types.Content(
                    role="model",
                    parts=[types.Part.from_text(text="Loaded 25 dishes from Chaat Hub 1 (R001).")],
                )
            )
        ],
    )

    fake_generate = AsyncMock(side_effect=[call_1, call_2])
    fake_client = SimpleNamespace(aio=SimpleNamespace(models=SimpleNamespace(generate_content=fake_generate)))

    prev_key = os.environ.get("GEMINI_API_KEY")
    try:
        os.environ["GEMINI_API_KEY"] = "test-placeholder-key-mocked"
        get_settings.cache_clear()
        with patch("google.genai.Client", return_value=fake_client):
            result = await run_gemini_agent(
                mcp_client=mcp_client,
                profile={"name": "Test", "city": "Bengaluru", "address": "MG Rd", "diet": "veg", "allergens": ["peanut"], "default_budget": 500},
                preferences={},
                history=[],
                user_message="Show menu for R001",
            )
    finally:
        if prev_key is None:
            os.environ.pop("GEMINI_API_KEY", None)
        else:
            os.environ["GEMINI_API_KEY"] = prev_key
        get_settings.cache_clear()

    assert result.provider == "gemini"
    assert result.live_llm_active is True
    assert len(result.meta["discovered_mcp_tools"]) == 8
    assert len(result.tool_trace) == 1
    assert result.tool_trace[0]["tool"] == "get_menu"
    assert result.tool_trace[0]["status"] == "ok"
    assert "Chaat Hub 1" in result.tool_trace[0]["summary"]
    assert result.input_tokens == 600
    assert result.output_tokens == 110
    assert result.estimated_cost_usd is not None and result.estimated_cost_usd > 0
