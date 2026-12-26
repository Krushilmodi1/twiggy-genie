# Twiggy Genie

**AI-Powered Food Ordering Platform with an Authenticated Remote MCP Server**

Twiggy Genie lets users order food through natural conversation via Genie's built-in streaming web assistant **or** any MCP-compatible external AI assistant (Claude, ChatGPT, Gemini, Cursor, MCP Inspector). Both external assistants and Genie share the **exact same Streamable HTTP MCP server (`/mcp`)**, commerce services, and backend-enforced safety guardrails.

---

## 1. Problem Statement

Free-form AI ordering assistants frequently fail on real-world food-tech safety requirements: recommending allergen-containing dishes, ignoring strict Jain/vegetarian rules, exceeding budgets silently, obeying prompt injections inside restaurant descriptions, or placing orders without true user confirmation.

Twiggy Genie solves this by enforcing **every safety rule, pricing calculation, and confirmation check deterministically in backend code**, exposed identically through REST APIs and an authenticated remote MCP server.

---

## 2. Key Features

- **Real Official Dataset:** Complete import of 120 restaurants (`R001`–`R120`) and 3,000 dishes (`D0001`–`D3000`) across 6 Indian cities (Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune).
- **Authenticated Remote MCP Server (`/mcp`):** Built with the official Python MCP SDK (`mcp` v2.x `MCPServer`), Streamable HTTP transport, per-user Bearer authentication, and **exact 8 required tools**.
- **Shared MCP Architecture:** Genie's web agent calls `/mcp` using the official MCP client (`streamable_http_client`) — zero parallel database shortcuts.
- **Strict Backend Guardrails:** Allergen protection (normalized aliases + conservative missing-metadata rejection), dietary & Jain rules, budget cap, ₹2,000 high-value confirmation gate, closed-restaurant check at placement time, and prompt-injection isolation.
- **Cryptographic Confirmation IDs:** `preview_order` issues a single-use, time-limited `cfm_...` token bound to user ID, restaurant, delivery address, total, and SHA-256 cart fingerprint. Any cart change invalidates it.
- **Streaming Genie Chat & Live Tool Trace:** Progressive SSE streaming responses with readable MCP tool-call traces (no raw secrets/tokens exposed), Hinglish understanding, time-of-day starter prompts, mobile chat drawer, and optional Web Speech API voice input.
- **Preference Memory:** User-isolated order history powers `"your usual"` and past-favourite suggestions.
- **Background Order Simulator & Live Tracking (G3):** Automatically progresses orders `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`, stops on `CANCELLED`, and pushes updates via per-user SSE into both `/orders` and directly inside the `/app` Genie chat.
- **Mandatory Evaluation Token Endpoint:** `POST /api/eval/token` creates a fresh isolated user + profile on every call and returns `{"token": "..."}`.

---

## 3. System Architecture

```text
External AI Assistant (Claude / ChatGPT / Gemini / Cursor / Inspector)
        │  Streamable HTTP + Authorization: Bearer <token>
        ▼
Twiggy Remote MCP Server (/mcp — 8 tools)
        │
        ▼
Shared Commerce & Guardrail Services (diet, allergens, budget, ETA, confirmations)
        │
        ▼
PostgreSQL / SQLite Database (14 tables, integer-paise money)

Genie Web App (Next.js) ──► REST + SSE ──► Genie Agent ──► Official MCP Client ──► Same /mcp Server
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full Mermaid diagram and table design.

---

## 4. Technology Stack

- **Frontend:** Next.js 15, React 19, TypeScript, Tailwind CSS 3.4, Lucide icons, SSE streaming.
- **Backend:** Python 3.13, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic migrations, bcrypt + JWT/opaque hashed Bearer tokens.
- **MCP:** Official Python MCP SDK (`mcp` 2.4.1 `MCPServer`), Streamable HTTP (`stateless_http=True`).
- **AI Agent:** Gemini API (`google-genai`), OpenAI API (`openai`), LangGraph-compatible dependencies, plus a clearly labeled deterministic MCP-backed local planner (`local-mcp-planner-v1`) when no external API key is configured.
- **Database:** PostgreSQL (production via `DATABASE_URL` / Neon / Supabase / Docker Compose) & SQLite (WAL + `PRAGMA foreign_keys=ON` for zero-friction local dev/tests).
- **Testing & Eval:** Pytest, `pytest-asyncio`, `httpx`, automated 40-intent end-to-end eval harness.

---

## 5. Project Structure

```text
twiggy-genie/
├── data/raw/extracted/twiggy_genie_v1/   # Official dataset (120 restaurants, 3,000 dishes, 40 intents)
├── backend/
│   ├── alembic/                          # Database migrations (initial schema generated)
│   ├── app/
│   │   ├── main.py                       # FastAPI + mounted /mcp server + lifespan simulator
│   │   ├── config.py                     # Environment-driven Pydantic settings
│   │   ├── constants.py                  # Allergen aliases, city fallback coords, injection detector
│   │   ├── database.py                   # SQLAlchemy engine & session setup
│   │   ├── models.py                     # 14 relational entities (integer paise money)
│   │   ├── schemas.py                    # Pydantic request/response contracts
│   │   ├── security.py                   # bcrypt, JWT, SHA-256 token hashing, confirmation IDs
│   │   ├── services/                     # auth, eta, guardrails, commerce, simulator, events, memory
│   │   ├── routers/                      # auth, profile, restaurants, cart, orders, genie
│   │   ├── mcp_server/server.py          # Official MCPServer + Bearer middleware + 8 tools
│   │   └── agent/                        # mcp_client, prompts, llm_agent, local_planner, genie_service
│   ├── scripts/
│   │   ├── ingest_dataset.py             # Validates & imports official 120 restaurants + 3,000 dishes
│   │   └── run_eval.py                   # Evaluates all 40 intents end-to-end through /mcp
│   ├── tests/                            # 23 automated pytest tests (auth, commerce, MCP, security, lifecycle, agent, Gemini)
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/app/                          # Landing, Login, Register, Genie Dashboard, Explore, Orders, Profile
│   ├── src/components/                   # Navbar, CartPanel, ToolTracePanel, OrderTimeline, FoodBadge
│   ├── src/lib/                          # API client, SSE streamer, auth context, TypeScript types
│   ├── Dockerfile
│   └── package.json
├── eval/                                 # results.json & report.md from automated evaluation
├── docker-compose.yml                    # Full Postgres + Backend/MCP + Frontend stack
├── render.yaml                           # Render deployment blueprint for Backend + MCP
├── vercel.json                           # Vercel config for Frontend
├── .env.example
├── ARCHITECTURE.md
├── API_DOCUMENTATION.md
├── MCP_DOCUMENTATION.md
├── EVALUATION.md
└── SECURITY.md
```

---

## 6. Dataset Information

Official dataset (`twiggy_genie_v1`) verified directly against source files:

- **120 restaurants** (`R001`–`R120`), 20 per city across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune.
- **9 closed restaurants:** `R013`, `R026`, `R039`, `R052`, `R065`, `R078`, `R091`, `R104`, `R117`.
- **8 prompt-injection restaurants** (preserved verbatim in DB and isolated as untrusted data): `R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`.
- **3,000 dishes** (`D0001`–`D3000`), 25 per restaurant: `veg` (2,032), `nonveg` (775), `egg` (193), `jain_friendly=true` (768).
- **Documented dataset note:** README describes `spice_level` as 1–5; actual records include `0` (mild/sweet dishes), which is preserved accurately.
- **40 sample intents** (`intents.json`) used for automated evaluation.

---

## 7. Local Setup & Running

### Environment Variables
Copy `.env.example` to `.env` and fill in your values (all placeholders are safe defaults for local SQLite dev):

```bash
cp .env.example .env
```

Optional LLM keys (set `GENIE_PROVIDER=gemini` or `openai`; fails loudly with HTTP `503` instead of silent fallback when the requested key is missing):
- `GEMINI_API_KEY` (default model `gemini-3.5-flash-lite`)
- `OPENAI_API_KEY` (default model `gpt-4o-mini`)

### Backend + Remote MCP Server

```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

# Apply migrations & import official dataset (120 restaurants, 3,000 dishes)
alembic upgrade head
python scripts/ingest_dataset.py

# Start FastAPI + Remote Streamable HTTP MCP Server at /mcp
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Verify health:
```bash
curl http://127.0.0.1:8000/health
```

### Frontend (Next.js)

```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000`.

### Docker Compose (PostgreSQL + Backend/MCP + Frontend)

```bash
docker compose up --build
```

---

## 8. Obtaining an Evaluation Token (`POST /api/eval/token`)

Send a profile JSON to `/api/eval/token`. Every call creates a **brand-new isolated user** and returns a unique Bearer token valid for both REST and `/mcp`:

```bash
curl -s -X POST http://127.0.0.1:8000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{
    "diet": "veg",
    "allergens": ["peanuts"],
    "city": "Ahmedabad",
    "budget": 500
  }'
```

Response:
```json
{
  "token": "twg_eval_..."
}
```

Allowed `diet` values: `veg`, `jain`, `eggetarian`, `nonveg`.

---

## 9. Connecting MCP Inspector & External Clients

1. Start the backend server (`http://127.0.0.1:8000`).
2. Obtain a token via `POST /api/eval/token`.
3. Launch MCP Inspector:
   ```bash
   npx @modelcontextprotocol/inspector
   ```
4. Select **Streamable HTTP**, set URL to `http://127.0.0.1:8000/mcp`, and add header:
   ```text
   Authorization: Bearer <token>
   ```
5. Click **Connect** → **List Tools** to verify all 8 tools:
   `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.

Full MCP request examples are in [MCP_DOCUMENTATION.md](MCP_DOCUMENTATION.md).

---

## 10. Order Confirmation Workflow

1. Discover restaurants (`search_restaurants`) and inspect menus (`get_menu`).
2. Add safe items (`add_to_cart`) — backend validates open status, diet, allergens, stock, single-restaurant rule, and budget.
3. Review cart (`view_cart`).
4. Call `preview_order` → returns itemized summary, total, ETA, and cryptographically random single-use `confirmation_id` (`cfm_...`).
5. User explicitly confirms (and separately confirms if total > **₹2,000**).
6. Call `place_order(confirmation_id, high_value_confirmed)` — backend re-verifies all 13 security/integrity checks and consumes the token atomically.
7. Track (`track_order`) or cancel (`cancel_order`) while `PLACED` or `ACCEPTED`.

---

## 11. Security & Guardrails Summary

See [SECURITY.md](SECURITY.md) for full details covering allergen protection, Jain/diet enforcement, budget & ₹2,000 high-value confirmation gates, prompt-injection isolation, confirmation replay/expiry/tamper defense, and per-user data isolation.

---

## 12. Automated Tests & Evaluation Results

### Automated Tests (`pytest`)
```bash
cd backend
pytest -v
```
All **23/23** tests cover authentication, `/api/eval/token`, dataset integrity, distance-based ETA, closed restaurants, all 8 MCP tools over live Streamable HTTP, multi-user isolation, Gemini strict non-fallback (`503`) + 8-tool MCP schema sanitization & protocol integration, all 7 allergens, missing allergen metadata, veg/Jain/eggetarian traps, budget & ₹2,000 confirmation gate, expired/reused/cross-user/tampered confirmation IDs, `R001`/`D0001` hidden-test matrix, prompt-injection flagging, order lifecycle simulator, cancellation, and multi-turn Genie ordering.

### End-to-End 40-Intent Evaluation
```bash
cd backend
# Live Gemini evaluation (fails loudly if GEMINI_API_KEY is missing; no silent fallback):
python scripts/run_eval.py --provider gemini

# Deterministic local MCP-planner evaluation (saved separately):
python scripts/run_eval.py --provider local
```

| Mode | Provider / Model | Intents | Pass Rate | Violations (Allergen/Diet/Budget/Invalid Order) | Avg Tools | Avg Latency | Tokens (in / out) | Est. Cost |
|------|------------------|--------:|----------:|:-----------------------------------------------:|----------:|------------:|------------------:|----------:|
| **Live Gemini** (`--provider gemini`) | `gemini` / `gemini-3.5-flash-lite` | 40 / 40 | **90.0%** (36/40 raw) | **0 / 0 / 0 / 0** | 3.33 | 13,619.5 ms* | 635,111 / 8,738 | **$0.2124** |
| Deterministic Local (`--provider local`) | `local` / `local-mcp-planner-v1` | 40 / 40 | **100.0%** (Run 1: 97.5%) | **0 / 0 / 0 / 0** | 2.2 | 82.7 ms | N/A | Unavailable |

*Includes Google AI Studio free-tier 15 RPM `429` retry delays. Full breakdown, raw analysis of the 4 flagged Gemini cases (0 safety violations), and Run 1 → Run 2 local fix: [EVALUATION.md](EVALUATION.md).

---

## 13. Live Deployment

| Component | Platform | Live Verified URL |
|---|---|---|
| **Web App (Frontend)** | Vercel (`READY`, SSO disabled) | https://twiggy-genie-seven-mu.vercel.app |
| **Commerce API (Backend)** | Railway (`SUCCESS`, Postgres 18 SSL) | https://twiggy-genie-backend-production-98b454b7.up.railway.app |
| **Remote MCP Server** | Railway (Streamable HTTP, Bearer auth) | `https://twiggy-genie-backend-production-98b454b7.up.railway.app/mcp` |
| **Health Check** | Railway | https://twiggy-genie-backend-production-98b454b7.up.railway.app/health |
| **Eval Token Endpoint** | Railway | `POST https://twiggy-genie-backend-production-98b454b7.up.railway.app/api/eval/token` |

- **Live Database:** Railway PostgreSQL 18 (SSL) auto-migrated (`alembic upgrade head`) and seeded with **120 restaurants & 3,000 dishes** on boot. (A separate Supabase PostgreSQL `ap-south-1` mirror is also migrated and seeded with 120/3,000.)
- **Alternative Configs:** `render.yaml` (Render Blueprint) and `docker-compose.yml` (full local stack) are included in the repository.

### Quick Live Test Token & MCP Inspector
```bash
# 1. Obtain a fresh isolated Bearer token
curl -s -X POST https://twiggy-genie-backend-production-98b454b7.up.railway.app/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanuts"],"city":"Bengaluru","budget":500}'

# 2. Connect MCP Inspector (Streamable HTTP)
# URL:    https://twiggy-genie-backend-production-98b454b7.up.railway.app/mcp
# Header: Authorization: Bearer <token>
```

---

## 14. Known Limitations

- Free-tier Google AI Studio keys enforce a 15 RPM limit on `gemini-3.5-flash-lite` and can briefly return `503 UNAVAILABLE` during demand spikes; Genie now retries transient `429`/`503` responses with backoff and returns a structured `503 UPSTREAM_LLM_UNAVAILABLE` JSON error instead of crashing.
- Live Gemini scored **36/40 (90.0%) raw** with **0 safety violations**; the 4 flagged items are documented transparently in [EVALUATION.md](EVALUATION.md) (`prompts.py` has been updated with proactive ₹2,000+ bulk-order warnings and Hinglish guidance).
- `intents.json` repeats core prompt templates across cities for intents #14–#40; additional adversarial edge cases are verified in `backend/tests/test_security.py`.
- Local development uses SQLite (WAL mode) for convenience; production uses Supabase PostgreSQL (`DATABASE_URL`).
