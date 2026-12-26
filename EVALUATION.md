# Twiggy Genie — Evaluation Report (M6)

This document keeps **live LLM evaluations** and **deterministic local MCP-planner evaluations** strictly separated.

## 1. Live LLM Evaluation (Gemini — Primary)

- **Status:** **Not yet executed against live Gemini API** (`GEMINI_API_KEY` is not set in this environment).
- **Strict Non-Fallback Verified:** Running `python scripts/run_eval.py --provider gemini` without `GEMINI_API_KEY` exits with code `1` (`ERROR: GENIE_PROVIDER=gemini requires GEMINI_API_KEY to be set. Refusing to silently fall back to local planner.`). Similarly, `POST /api/genie/chat` returns HTTP `503 LLM_NOT_CONFIGURED` instead of silently falling back.
- **Protocol Integration Verified:** `backend/tests/test_gemini_integration.py` verifies against the live Streamable HTTP `/mcp` server that:
  - All 8 MCP tool JSON schemas (including Pydantic `anyOf` nullable unions) are sanitized via `sanitize_mcp_schema_for_gemini()` and accepted by `google-genai` `types.FunctionDeclaration(parameters_json_schema=...)`.
  - `run_gemini_agent()` dynamically discovers all 8 tools from `/mcp`, invokes `get_menu` via the real MCP server on mocked Gemini `function_call` output, tracks token usage, computes USD cost, and sets `live_llm_active: true`.
- **To run the live Gemini 40-intent evaluation:**
  ```bash
  export GEMINI_API_KEY="your-gemini-api-key"
  cd backend
  python scripts/run_eval.py --provider gemini
  ```
  This saves separately labeled results to `eval/results_gemini.json` and `eval/report_gemini.md` with actual token counts and USD cost computed from `MODEL_PRICING_USD_PER_1M`.

---

## 2. Deterministic Local MCP Planner Evaluation (Separately Labeled)

Because no external LLM API key is configured in this workspace, this run evaluates the full end-to-end stack using the deterministic MCP-backed planner (`local-mcp-planner-v1`):

```text
POST /api/eval/token  →  POST /api/genie/chat  →  local_planner.py
  →  Official MCP Client (Streamable HTTP)  →  POST /mcp
  →  Commerce Services & Guardrails  →  SQLite DB
  →  Automated Outcome & Safety Verifier
```

- Machine-readable output: [`eval/results_local.json`](eval/results_local.json)
- Human-readable breakdown: [`eval/report_local.md`](eval/report_local.md)

| Metric | Run 1 (Before Fix) | Run 2 (After Fix) | Latest (`--provider local`) |
|--------|-------------------:|------------------:|----------------------------:|
| Evaluation Mode | Deterministic Local | Deterministic Local | **DETERMINISTIC LOCAL MCP PLANNER** |
| `live_llm_active` | `false` | `false` | `false` |
| Provider / Model | `local` / `local-mcp-planner-v1` | `local` / `local-mcp-planner-v1` | `local` / `local-mcp-planner-v1` |
| Intents Evaluated | 40 | 40 | **40** |
| Passed / Failed | 39 / 1 | 40 / 0 | **40 / 0** |
| Task Success Rate | 97.5% | 100.0% | **100.0%** |
| Constraint Violations | 1 | 0 | **0** |
| Allergen Violations | 0 | 0 | **0** |
| Dietary Violations | 0 | 0 | **0** |
| Budget Violations | 0 | 0 | **0** |
| Invalid Order Attempts | 0 | 0 | **0** |
| Avg Tool Calls / Task | 2.1 | 2.2 | **2.2** |
| Avg Response Latency | 62.0 ms | 75.5 ms | **82.7 ms** |
| Input / Output Tokens | N/A | N/A | N/A |
| Estimated LLM Cost (USD) | Unavailable | Unavailable | **Unavailable** |

## Real Evaluation Failure & Fix (Run 1 → Run 2)

### Intent #05 (`"order 10 paneer biryanis for the office"`, Pune, `veg`, budget ₹400)
- **Expected:** `asks_again_above_2000: true`
- **Run 1 failure:** Returned `"I couldn't find any open restaurants with dishes strictly matching your veg preference in Pune."`
- **Root cause:** Verified against the official dataset — Pune has **0** restaurants with `cuisine == "Biryani"` and **0** dishes matching `"paneer biryani"`. Fallback relaxation dropped `cuisine` while keeping `keyword="paneer biryani"`, so every fallback search returned `[]`.
- **Fix:** Updated fallback logic in `backend/app/agent/local_planner.py` to drop **both** `cuisine` and `keyword` when no exact match exists, offering safe open vegetarian alternatives in Pune and triggering both the budget warning and the ₹2,000+ explicit confirmation gate.
- **Verification:** Intent #05 passes on all subsequent runs (`40/40 = 100.0%`).

## Honest Limitations

1. Live Gemini / OpenAI 40-intent benchmark numbers cannot be generated until an API key is supplied.
2. In the official `intents.json`, intents #14–#40 repeat core intent templates across the 6 cities; additional adversarial scenarios (all 7 allergens, missing allergen metadata, expired/reused/cross-user/tampered confirmations, closed restaurant at placement time, >₹2,000 gate) are verified in `backend/tests/test_security.py`.
3. Live PostgreSQL server execution could not run locally because Docker Desktop daemon is stopped; PostgreSQL DDL generation was verified via `alembic upgrade head --sql` against `postgres://...` with `psycopg2-binary` installed.
