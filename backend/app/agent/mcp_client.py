from __future__ import annotations

import json
import time
from typing import Any, List

import httpx2
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

from app.config import get_settings


def summarize_tool_result(tool_name: str, result_data: dict[str, Any]) -> str:
    if not result_data.get("ok", False):
        return f"Blocked: {result_data.get('message') or result_data.get('error', 'error')}"

    if tool_name == "search_restaurants":
        count = result_data.get("count", 0)
        return f"Found {count} matching restaurant{'s' if count != 1 else ''}"
    if tool_name == "get_menu":
        rest = result_data.get("restaurant", {})
        return f"Loaded {result_data.get('count', 0)} dishes from {rest.get('name', 'restaurant')}"
    if tool_name == "add_to_cart":
        cart = result_data.get("cart", {})
        return f"Cart updated ({cart.get('item_count', 0)} item(s), ₹{cart.get('total', 0):.2f})"
    if tool_name == "view_cart":
        cart = result_data.get("cart", {})
        if not cart.get("items"):
            return "Cart is currently empty"
        return f"Viewing cart ({cart.get('item_count', 0)} item(s), ₹{cart.get('total', 0):.2f})"
    if tool_name == "preview_order":
        prev = result_data.get("preview", {})
        return f"Preview generated (₹{prev.get('total', 0):.2f}, ETA {prev.get('eta_minutes', '?')} min)"
    if tool_name == "place_order":
        order = result_data.get("order", {})
        return f"Order {order.get('id', '')} placed (₹{order.get('total', 0):.2f})"
    if tool_name == "track_order":
        order = result_data.get("order", {})
        return f"Order {order.get('id', '')} status: {order.get('status', '')}"
    if tool_name == "cancel_order":
        order = result_data.get("order", {})
        return f"Order {order.get('id', '')} cancelled"
    return "Completed"


class TwiggyMCPClient:
    """
    Genuine MCP client that connects to the live Twiggy Remote MCP Server
    at `/mcp` over Streamable HTTP using the authenticated user's Bearer token.

    Genie uses THIS client for all commerce actions so it obeys the exact same
    protocol, schemas, authentication, and backend guardrails as external clients.
    """

    def __init__(self, bearer_token: str, mcp_url: str | None = None) -> None:
        settings = get_settings()
        self.bearer_token = bearer_token
        self.mcp_url = (mcp_url or settings.mcp_url).rstrip("/")

    async def list_tools(self) -> List[dict[str, Any]]:
        headers = {"Authorization": f"Bearer {self.bearer_token}"}
        async with httpx2.AsyncClient(headers=headers, timeout=30.0) as http_client:
            async with streamable_http_client(self.mcp_url, http_client=http_client) as (read_stream, write_stream):
                async with ClientSession(read_stream, write_stream) as session:
                    await session.initialize()
                    res = await session.list_tools()
                    return [
                        {
                            "name": t.name,
                            "description": t.description or "",
                            "input_schema": t.inputSchema if hasattr(t, "inputSchema") else getattr(t, "input_schema", {}),
                        }
                        for t in res.tools
                    ]

    async def call_tool(
        self,
        name: str,
        arguments: dict[str, Any] | None = None,
    ) -> tuple[dict[str, Any], dict[str, Any]]:
        """
        Invoke a tool on the remote /mcp server over Streamable HTTP.
        Returns (parsed_result_dict, sanitized_trace_entry).
        """
        args = arguments or {}
        started = time.perf_counter()
        headers = {"Authorization": f"Bearer {self.bearer_token}"}

        try:
            async with httpx2.AsyncClient(headers=headers, timeout=30.0) as http_client:
                async with streamable_http_client(self.mcp_url, http_client=http_client) as (read_stream, write_stream):
                    async with ClientSession(read_stream, write_stream) as session:
                        await session.initialize()
                        res = await session.call_tool(name, args)
                        text_parts = [
                            getattr(block, "text", "")
                            for block in (res.content or [])
                            if getattr(block, "text", None)
                        ]
                        raw_text = "\n".join(text_parts).strip()
                        try:
                            parsed = json.loads(raw_text) if raw_text else {"ok": not res.isError}
                        except json.JSONDecodeError:
                            parsed = {"ok": not res.isError, "raw": raw_text}
        except Exception as exc:
            parsed = {"ok": False, "error": "MCP_CALL_FAILED", "message": str(exc)}

        duration_ms = int((time.perf_counter() - started) * 1000)
        trace = {
            "tool": name,
            "args": args,
            "status": "ok" if parsed.get("ok") else "error",
            "summary": summarize_tool_result(name, parsed),
            "duration_ms": duration_ms,
        }
        return parsed, trace
