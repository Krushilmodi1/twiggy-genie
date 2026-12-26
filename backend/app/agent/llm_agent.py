from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable, List, Optional

from app.agent.mcp_client import TwiggyMCPClient
from app.agent.prompts import build_genie_system_prompt
from app.config import get_settings

TraceCallback = Callable[[dict[str, Any]], Awaitable[None]]

# Published pricing approximations (USD per 1M tokens) — documented in EVALUATION.md.
# If a model is not listed here, estimated_cost_usd is returned honestly as None.
MODEL_PRICING_USD_PER_1M = {
    "gemini-3.5-flash-lite": {"input": 0.30, "output": 2.50},
    "gemini-2.5-flash": {"input": 0.15, "output": 0.60},
    "gemini-2.0-flash": {"input": 0.10, "output": 0.40},
    "gemini-2.5-pro": {"input": 1.25, "output": 10.00},
    "gpt-4o-mini": {"input": 0.15, "output": 0.60},
    "gpt-4o": {"input": 2.50, "output": 10.00},
}


@dataclass
class AgentTurnResult:
    reply: str
    tool_trace: List[dict[str, Any]] = field(default_factory=list)
    context_update: dict[str, Any] = field(default_factory=dict)
    provider: str = "local"
    model: str = "local-mcp-planner-v1"
    live_llm_active: bool = False
    input_tokens: Optional[int] = None
    output_tokens: Optional[int] = None
    estimated_cost_usd: Optional[float] = None
    meta: dict[str, Any] = field(default_factory=dict)


def estimate_cost(model: str, input_tokens: Optional[int], output_tokens: Optional[int]) -> Optional[float]:
    if input_tokens is None or output_tokens is None:
        return None
    pricing = MODEL_PRICING_USD_PER_1M.get(model)
    if not pricing:
        return None
    return round((input_tokens * pricing["input"] + output_tokens * pricing["output"]) / 1_000_000, 6)


def sanitize_mcp_schema_for_gemini(schema: dict[str, Any]) -> dict[str, Any]:
    """
    Convert MCP/Pydantic JSON Schema (e.g. anyOf: [{type: 'string'}, {type: 'null'}])
    into a clean JSON Schema universally accepted by Gemini function calling.
    """
    raw_props = schema.get("properties") or {}
    clean_props: dict[str, Any] = {}
    for prop_name, prop_def in raw_props.items():
        if not isinstance(prop_def, dict):
            continue
        if "anyOf" in prop_def and isinstance(prop_def["anyOf"], list):
            non_null = [b for b in prop_def["anyOf"] if isinstance(b, dict) and b.get("type") != "null"]
            entry: dict[str, Any] = dict(non_null[0]) if non_null else {"type": "string"}
            if "description" in prop_def:
                entry["description"] = prop_def["description"]
        else:
            entry = {k: v for k, v in prop_def.items() if k != "title"}
        clean_props[prop_name] = entry

    out: dict[str, Any] = {"type": "object", "properties": clean_props}
    if schema.get("required"):
        out["required"] = list(schema["required"])
    return out


async def run_gemini_agent(
    *,
    mcp_client: TwiggyMCPClient,
    profile: dict[str, Any],
    preferences: dict[str, Any],
    history: List[dict[str, str]],
    user_message: str,
    on_trace: Optional[TraceCallback] = None,
) -> AgentTurnResult:
    """
    Native async Gemini function-calling loop connected directly to the live /mcp server.
    Discovers all 8 MCP tools dynamically over Streamable HTTP.
    """
    from google import genai
    from google.genai import types

    settings = get_settings()
    if not settings.gemini_api_key.strip():
        raise RuntimeError("GEMINI_API_KEY is required when running in Gemini live LLM mode.")

    client = genai.Client(api_key=settings.gemini_api_key.strip())
    tools_meta = await mcp_client.list_tools()
    discovered_tools = [t["name"] for t in tools_meta]

    func_decls = []
    for t in tools_meta:
        raw_schema = t.get("input_schema") or {"type": "object", "properties": {}}
        clean_schema = sanitize_mcp_schema_for_gemini(raw_schema)
        func_decls.append(
            types.FunctionDeclaration(
                name=t["name"],
                description=(t.get("description") or "").strip(),
                parameters_json_schema=clean_schema,
            )
        )

    system_instruction = build_genie_system_prompt(profile, preferences)
    contents: List[Any] = []
    for msg in history[-12:]:
        role = "user" if msg["role"] == "user" else "model"
        contents.append(types.Content(role=role, parts=[types.Part.from_text(text=msg["content"])]))
    contents.append(types.Content(role="user", parts=[types.Part.from_text(text=user_message)]))

    tool_trace: List[dict[str, Any]] = []
    total_in = 0
    total_out = 0
    final_text = ""

    for _ in range(10):
        response = None
        for attempt in range(4):
            try:
                response = await client.aio.models.generate_content(
                    model=settings.gemini_model,
                    contents=contents,
                    config=types.GenerateContentConfig(
                        system_instruction=system_instruction,
                        tools=[types.Tool(function_declarations=func_decls)],
                        temperature=0.2,
                    ),
                )
                break
            except Exception as exc:
                import asyncio as _asyncio, re as _re
                msg = str(exc)
                if "429" in msg or "RESOURCE_EXHAUSTED" in msg:
                    if "PerDay" in msg or "per_day" in msg.lower():
                        raise
                    m = _re.search(r"retry in (\d+(?:\.\d+)?)s", msg, _re.I)
                    wait_s = min(65.0, float(m.group(1)) + 2.0) if m else (15.0 * (attempt + 1))
                    if attempt < 3:
                        await _asyncio.sleep(wait_s)
                        continue
                if any(tok in msg for tok in ("503", "UNAVAILABLE", "overloaded", "500 INTERNAL")):
                    if attempt < 2:
                        await _asyncio.sleep(2.0 * (attempt + 1))
                        continue
                raise
        if response is None:
            break
        usage = getattr(response, "usage_metadata", None)
        if usage:
            total_in += int(getattr(usage, "prompt_token_count", 0) or 0)
            total_out += int(getattr(usage, "candidates_token_count", 0) or 0)

        candidate = response.candidates[0] if response.candidates else None
        if not candidate or not candidate.content or not candidate.content.parts:
            break

        contents.append(candidate.content)
        fn_calls = [p.function_call for p in candidate.content.parts if getattr(p, "function_call", None)]
        if not fn_calls:
            text_parts = [p.text for p in candidate.content.parts if getattr(p, "text", None)]
            final_text = "\n".join(text_parts).strip()
            break

        response_parts = []
        for fc in fn_calls:
            args = dict(fc.args) if fc.args else {}
            result, trace = await mcp_client.call_tool(fc.name, args)
            tool_trace.append(trace)
            if on_trace:
                await on_trace(trace)
            response_parts.append(
                types.Part.from_function_response(name=fc.name, response={"result": result})
            )
        contents.append(types.Content(role="user", parts=response_parts))

    return AgentTurnResult(
        reply=final_text or "I processed your request using our live menu, but couldn't form a reply. Please try rephrasing.",
        tool_trace=tool_trace,
        provider="gemini",
        model=settings.gemini_model,
        live_llm_active=True,
        input_tokens=total_in or None,
        output_tokens=total_out or None,
        estimated_cost_usd=estimate_cost(settings.gemini_model, total_in, total_out),
        meta={
            "mode": "live_llm",
            "live_llm_active": True,
            "discovered_mcp_tools": discovered_tools,
        },
    )


async def run_openai_agent(
    *,
    mcp_client: TwiggyMCPClient,
    profile: dict[str, Any],
    preferences: dict[str, Any],
    history: List[dict[str, str]],
    user_message: str,
    on_trace: Optional[TraceCallback] = None,
) -> AgentTurnResult:
    """Native async OpenAI tool-calling loop connected directly to the live /mcp server."""
    from openai import AsyncOpenAI

    settings = get_settings()
    if not settings.openai_api_key.strip():
        raise RuntimeError("OPENAI_API_KEY is required when running in OpenAI live LLM mode.")

    client = AsyncOpenAI(api_key=settings.openai_api_key.strip())
    tools_meta = await mcp_client.list_tools()
    discovered_tools = [t["name"] for t in tools_meta]

    openai_tools = [
        {
            "type": "function",
            "function": {
                "name": t["name"],
                "description": (t.get("description") or "").strip(),
                "parameters": t.get("input_schema") or {"type": "object", "properties": {}},
            },
        }
        for t in tools_meta
    ]

    messages: List[dict[str, Any]] = [
        {"role": "system", "content": build_genie_system_prompt(profile, preferences)}
    ]
    for msg in history[-12:]:
        messages.append({"role": "user" if msg["role"] == "user" else "assistant", "content": msg["content"]})
    messages.append({"role": "user", "content": user_message})

    tool_trace: List[dict[str, Any]] = []
    total_in = 0
    total_out = 0
    final_text = ""

    for _ in range(10):
        resp = await client.chat.completions.create(
            model=settings.openai_model,
            messages=messages,
            tools=openai_tools,
            temperature=0.2,
        )
        if resp.usage:
            total_in += resp.usage.prompt_tokens or 0
            total_out += resp.usage.completion_tokens or 0

        msg = resp.choices[0].message
        if not msg.tool_calls:
            final_text = (msg.content or "").strip()
            break

        messages.append(
            {
                "role": "assistant",
                "content": msg.content or "",
                "tool_calls": [
                    {
                        "id": tc.id,
                        "type": "function",
                        "function": {"name": tc.function.name, "arguments": tc.function.arguments},
                    }
                    for tc in msg.tool_calls
                ],
            }
        )

        for tc in msg.tool_calls:
            try:
                args = json.loads(tc.function.arguments or "{}")
            except json.JSONDecodeError:
                args = {}
            result, trace = await mcp_client.call_tool(tc.function.name, args)
            tool_trace.append(trace)
            if on_trace:
                await on_trace(trace)
            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": tc.id,
                    "content": json.dumps(result, ensure_ascii=False),
                }
            )

    return AgentTurnResult(
        reply=final_text or "I checked our live menu but couldn't generate a response. Please try again.",
        tool_trace=tool_trace,
        provider="openai",
        model=settings.openai_model,
        live_llm_active=True,
        input_tokens=total_in or None,
        output_tokens=total_out or None,
        estimated_cost_usd=estimate_cost(settings.openai_model, total_in, total_out),
        meta={
            "mode": "live_llm",
            "live_llm_active": True,
            "discovered_mcp_tools": discovered_tools,
        },
    )
