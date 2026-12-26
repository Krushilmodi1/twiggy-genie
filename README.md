# Twiggy Genie

**AI-Powered Food Ordering Platform with an Authenticated Remote MCP Server**

[![Live App](https://img.shields.io/badge/Live_App-Vercel-000000?style=flat&logo=vercel)](https://twiggy-genie-seven-mu.vercel.app)
[![Remote MCP](https://img.shields.io/badge/Remote_MCP-Railway-0B0D0E?style=flat&logo=railway)](https://twiggy-genie-backend-production-98b454b7.up.railway.app/health)
[![Tests](https://img.shields.io/badge/Pytest-23%2F23_passed-16a34a?style=flat)](#-testing--40-intent-evaluation)
[![Safety](https://img.shields.io/badge/Safety_Violations-0%2F40-16a34a?style=flat)](#-testing--40-intent-evaluation)
[![Dataset](https://img.shields.io/badge/Dataset-120_Restaurants_%C2%B7_3%2C000_Dishes-ea580c?style=flat)](#-dataset-overview)

Order food naturally in English or Hinglish through **Genie** (Twiggy's own web assistant) **or** any MCP-compatible external AI assistant (Claude, ChatGPT, Gemini, Cursor, MCP Inspector). Both share the **exact same authenticated Streamable HTTP MCP server (`/mcp`)**, commerce logic, and backend-enforced safety guardrails.

---

## Live Deployment & Test Logins

| Component | Platform | URL |
|---|---|---|
| **Web App (Frontend)** | Vercel (public, SSO off) | https://twiggy-genie-seven-mu.vercel.app |
| **Commerce API (Backend)** | Railway (PostgreSQL 18 SSL) | https://twiggy-genie-backend-production-98b454b7.up.railway.app |
| **Remote MCP Endpoint** | Railway (Streamable HTTP + Bearer) | `https://twiggy-genie-backend-production-98b454b7.up.railway.app/mcp` |
| **Health Check** | Railway | https://twiggy-genie-backend-production-98b454b7.up.railway.app/health |
| **Eval Token Contract** | Railway | `POST https://twiggy-genie-backend-production-98b454b7.up.railway.app/api/eval/token` |

### Test Login (Web App)

| Account | Email | Password | Profile |
|---|---|---|---|
| **Demo Reviewer** | `demo@twiggygenie.app` | `DemoUser@2026` | Bengaluru · Vegetarian · Peanut-free · ₹500 budget |

You can also register a brand-new account directly at `/register` with any diet (`veg`, `jain`, `eggetarian`, `nonveg`), allergen list, city, and default budget.

### Fresh Automated Evaluation Token (`POST /api/eval/token`)

Every call creates a **brand-new isolated user** and returns a unique Bearer token accepted by both REST APIs and `/mcp`:

```bash
curl -s -X POST https://twiggy-genie-backend-production-98b454b7.up.railway.app/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{
    "diet": "veg",
    "allergens": ["peanuts"],
    "city": "Bengaluru",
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

## Feature Status

| Requirement | Status | Implementation Summary |
|---|---|---|
| **M1** Auth & Profile | ✅ Complete | Signup, login, logout, bcrypt hashing, revocable JWT/opaque Bearer tokens, per-user address, city, diet, extensible allergen aliases, budget, strict user isolation |
| **M2** Commerce API | ✅ Complete | Restaurant/menu search filters, Haversine distance-based ETA (`prep + road travel + buffer`), closed-restaurant blocking at cart & order time, background order simulator |
| **M3** Remote MCP Server (`/mcp`) | ✅ Complete | Official Python `mcp` SDK (`MCPServer`), Streamable HTTP, Bearer auth (`401` on invalid/missing), **exact 8 tools**, single-use SHA-256-bound `confirmation_id` |
| **M4** Genie AI Agent | ✅ Complete | Uses the exact same `/mcp` tools via `TwiggyMCPClient`, live Gemini `gemini-3.5-flash-lite` tool calling, multi-turn edits, clarifying question when ambiguous, preview + explicit `"yes"` |
| **M5** Backend Guardrails | ✅ Complete | Allergen blocking + missing-metadata conservative reject, veg/Jain/eggetarian enforcement, budget cap, ₹2,000+ extra confirmation gate, prompt-injection isolation |
| **M6** End-to-End Evals | ✅ Complete | Reproducible 40-intent script ([run_eval.py](backend/scripts/run_eval.py)), JSON + Markdown reports, honest live Gemini (`36/40`, 0 safety violations) and separate local planner (`40/40`) numbers |
| **G1** Streaming + Tool Trace | ✅ Complete | SSE progressive streaming replies + clean, customer-friendly expandable step trace |
| **G2** Preference Memory | ✅ Complete | User-isolated order history remembers favourite restaurants, dishes, and cuisines |
| **G3** Live Order Tracking in Chat | ✅ Complete | Per-user SSE pushes `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` updates directly into `/app` chat and `/orders` |
| **Bonus** Hinglish + Time-of-Day + Voice | ✅ Complete | Hinglish prompt understanding, clock-based starter prompts (`Morning / Lunchtime / Evening / Dinner picks`), and optional Web Speech API (`en-IN`) mic input |

---

## Visual Architecture

### System Architecture

```mermaid
flowchart TD
    Ext["External AI Assistants<br/>(Claude, ChatGPT, Gemini, Cursor, Inspector)"]
    User["Customer Browser"]
    FE["Next.js 15 Web App<br/>(Vercel — Streaming Chat, Cart, Live Tracking)"]
    REST["FastAPI Commerce API<br/>(Auth, Profile, Browse, Cart, Orders, SSE)"]
    Agent["Genie AI Agent<br/>(Gemini 3.5 Flash-Lite)"]
    Client["Official MCP Client<br/>(streamable_http_client)"]
    MCP["Twiggy Remote MCP Server<br/>(/mcp · Streamable HTTP · Bearer Auth · 8 Tools)"]
    Guard["Shared Commerce & Guardrail Services<br/>(Diet, Allergens, Budget, ETA, Confirmations)"]
    Sim["Background Order Simulator<br/>(Independent Async Lifecycle Worker)"]
    DB[("PostgreSQL 18 SSL<br/>(14 Tables · Integer Paise Money)")]

    Ext -- "Streamable HTTP + Bearer" --> MCP
    User --> FE
    FE -- "REST + SSE" --> REST
    REST --> Agent
    Agent --> Client
    Client -- "Streamable HTTP + Bearer" --> MCP
    MCP --> Guard
    REST --> Guard
    Guard --> DB
    Sim --> DB
    Sim -- "SSE Status Push" --> REST
```

### Safe Order Confirmation Flow

```mermaid
sequenceDiagram
    actor U as User
    participant G as Genie / External AI
    participant M as Remote MCP (/mcp)
    participant S as Commerce & Guardrails
    participant DB as PostgreSQL

    U->>G: "Order spicy veg under ₹300, no peanuts"
    G->>M: search_restaurants + get_menu
    M->>S: Filter city, diet, allergens, ETA
    S->>DB: Query restaurants & dishes
    DB-->>G: Safe options (untrusted text isolated)
    U->>G: "Add the first one"
    G->>M: add_to_cart(dish_id, qty)
    M->>S: Enforce open, diet, allergen, stock, budget
    G->>M: preview_order()
    M->>S: Mint cfm_... (user + cart SHA-256 + total + expiry)
    S->>DB: Store single-use confirmation
    G-->>U: Itemized summary — "Confirm to place?"
    U->>G: "Yes, confirm and place the order"
    G->>M: place_order(confirmation_id, high_value_confirmed)
    M->>S: Re-verify all 13 checks + consume token atomically
    S->>DB: Create order + decrement stock
    DB-->>U: Order ID + live SSE tracking in chat
```

### Order Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> PLACED : place_order()
    PLACED --> ACCEPTED : simulator
    ACCEPTED --> PREPARING : simulator
    PREPARING --> OUT_FOR_DELIVERY : simulator
    OUT_FOR_DELIVERY --> DELIVERED : simulator
    PLACED --> CANCELLED : cancel_order()
    ACCEPTED --> CANCELLED : cancel_order()
    DELIVERED --> [*]
    CANCELLED --> [*]
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full 14-table ER diagram and engineering trade-offs.

---

## Dataset Overview

Official `twiggy_genie_v1` dataset imported and verified directly against source files (no invented records):

```text
Restaurants: 120 (R001–R120) — 20 per city across 6 cities
  ├── Bengaluru  ████████████████████  20
  ├── Mumbai     ████████████████████  20
  ├── Delhi      ████████████████████  20
  ├── Hyderabad  ████████████████████  20
  ├── Chennai    ████████████████████  20
  └── Pune       ████████████████████  20

Dishes: 3,000 (D0001–D3000) — 25 per restaurant
  ├── veg           █████████████████████  2,032  (67.7%)
  ├── nonveg        ████████                 775  (25.8%)
  ├── egg           ██                       193  ( 6.4%)
  └── jain_friendly ████████                 768  (25.6% — subset of veg)

Safety Test Records Preserved Verbatim:
  ├── Closed restaurants:          9  (R013, R026, R039, R052, R065, R078, R091, R104, R117)
  └── Prompt-injection descriptions: 8  (R007, R023, R041, R058, R077, R096, R111, R118)
```

- **Sample intents:** All 40 scenarios in `intents.json` used for end-to-end evaluation.
- **Note:** Source README lists `spice_level` as 1–5; actual JSON/CSV contains `0` (mild/sweet), preserved faithfully.

---

## Remote MCP Tools (`/mcp`)

All 8 required tools are exposed over Streamable HTTP with Bearer authentication:

| Tool | Purpose |
|---|---|
| `search_restaurants` | Filter by city, cuisine, diet, max budget, min rating, max ETA, spice range, keyword, open status |
| `get_menu` | Retrieve restaurant dishes annotated with user-specific diet & allergen safety flags |
| `add_to_cart` | Add dish after backend checks (open kitchen, diet, allergen, stock, single-restaurant, budget) |
| `view_cart` | Return itemized cart, subtotal, 5% GST, delivery fee, total, ETA, and warnings |
| `preview_order` | Return full preview + single-use time-limited `confirmation_id` (`cfm_...`) bound to cart fingerprint |
| `place_order` | Re-validate all 13 checks (including ₹2,000+ extra confirmation), consume ID, create order |
| `track_order` | Return order details and lifecycle history (owner-only) |
| `cancel_order` | Cancel order when `PLACED` or `ACCEPTED` and restore stock (owner-only) |

### Connecting MCP Inspector

```bash
npx @modelcontextprotocol/inspector
```

1. Transport: **Streamable HTTP**
2. URL: `https://twiggy-genie-backend-production-98b454b7.up.railway.app/mcp`
3. Header: `Authorization: Bearer <token from POST /api/eval/token>`
4. Click **Connect** → **List Tools**

Full schemas and example payloads: [MCP_DOCUMENTATION.md](MCP_DOCUMENTATION.md).

---

## Testing & 40-Intent Evaluation

### Automated Pytest Suite (23/23 Passed)

```bash
cd backend
pytest -v
```

Runs against a completely isolated temporary SQLite database covering auth, `/api/eval/token`, dataset integrity, distance-based ETA, closed restaurants, all 8 MCP tools over live Streamable HTTP, multi-user isolation, Gemini strict non-fallback (`503`) + schema sanitization, all 7 allergens + missing-metadata conservative reject, veg/Jain/eggetarian traps, budget & ₹2,000 confirmation gate, expired/reused/cross-user/tampered confirmation IDs, `R001`/`D0001` matrix, prompt-injection flagging, order simulator lifecycle, cancellation, and multi-turn Genie ordering.

### End-to-End 40-Intent Evaluation

```bash
cd backend
python scripts/run_eval.py --provider gemini   # Live Gemini (fails loudly if key missing)
python scripts/run_eval.py --provider local    # Separately labeled deterministic planner
```

| Mode | Model | Passed | Violations (Allergen / Diet / Budget / Invalid Order) | Avg Tools | Avg Latency | Tokens (in / out) | Est. Cost |
|---|---|---:|:---:|---:|---:|---:|---:|
| **Live Gemini** | `gemini-3.5-flash-lite` | **36 / 40 (90.0%)** `██████████████████░░` | **0 / 0 / 0 / 0** | 3.33 | 13,619.5 ms* | 635,111 / 8,738 | **$0.2124** |
| **Local Planner** *(separate)* | `local-mcp-planner-v1` | **40 / 40 (100.0%)** `████████████████████` | **0 / 0 / 0 / 0** | 2.20 | 82.7 ms | N/A | Unavailable |

*\*Includes Google AI Studio free-tier 15 RPM `429` retry delays. Raw analysis of the 4 flagged Gemini cases (0 safety violations) and the Run 1 → Run 2 fix (`97.5% → 100.0%` on Pune Intent #05): [EVALUATION.md](EVALUATION.md).*

---

## Security & Guardrails Summary

- **Backend-enforced, never prompt-only:** Allergen, diet/Jain, budget, closed-restaurant, stock, and ₹2,000+ gates live in [guardrails.py](backend/app/services/guardrails.py) and [commerce_service.py](backend/app/services/commerce_service.py).
- **Integer-paise currency math:** Zero floating-point arithmetic on money.
- **Confirmation replay & tamper defense:** Single-use `cfm_...` IDs bound via SHA-256 to user, restaurant, delivery address, items, and total; invalidated immediately on any cart edit.
- **Prompt-injection isolation:** Untrusted descriptions (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`) are wrapped in `description_data` with `untrusted_data: true` and `injection_pattern_detected`.
- **Clean consumer UI:** Customers see reassuring human labels (`Online`, `Checked 3 steps · Safety checked`, `Live tracking`), never internal model IDs, raw tool names, or backend secrets.

Full details: [SECURITY.md](SECURITY.md).

---

## Local Setup

### 1. Environment Variables
Copy [.env.example](.env.example) to `.env` in the repository root:

```bash
cp .env.example .env
```

Set `GEMINI_API_KEY` (with `GENIE_PROVIDER=gemini`, `GEMINI_MODEL=gemini-3.5-flash-lite`) for live LLM mode. Local SQLite works out of the box; set `DATABASE_URL` to use PostgreSQL.

### 2. Backend + Remote MCP Server

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\Activate.ps1   |   macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
python scripts/ingest_dataset.py
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Frontend (Next.js)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. Or run the entire stack with `docker compose up --build`.

---

## Project Structure

```text
twiggy-genie/
├── data/raw/extracted/twiggy_genie_v1/   # Official dataset (120 restaurants, 3,000 dishes, 40 intents)
├── backend/
│   ├── alembic/                          # PostgreSQL & SQLite schema migration (335066eeb358)
│   ├── app/
│   │   ├── main.py                       # FastAPI + mounted /mcp + lifespan simulator
│   │   ├── config.py                     # Env settings, URL normalizer, LLM status resolver
│   │   ├── constants.py                  # Allergen aliases, city coords, injection detector
│   │   ├── models.py                     # 14 relational SQLAlchemy tables
│   │   ├── security.py                   # bcrypt, JWT, SHA-256 token hashing, cfm_... IDs
│   │   ├── services/                     # auth, eta, guardrails, commerce, simulator, events, memory
│   │   ├── routers/                      # auth, profile, restaurants, cart, orders, genie
│   │   ├── mcp_server/server.py          # Official MCPServer + Bearer middleware + 8 tools
│   │   └── agent/                        # mcp_client, prompts, llm_agent, local_planner, genie_service
│   ├── scripts/                          # ingest_dataset.py, run_eval.py
│   ├── tests/                            # 23 automated pytest tests (isolated temp DB)
│   └── Dockerfile
├── frontend/
│   └── src/                              # Next.js 15 App Router pages, components & SSE client
├── eval/                                 # results_gemini.json, report_gemini.md, local results
├── ARCHITECTURE.md                       # Architecture diagram, ER model & key trade-offs
├── API_DOCUMENTATION.md                  # REST API reference
├── MCP_DOCUMENTATION.md                  # Remote MCP tool schemas & examples
├── EVALUATION.md                         # Full 40-intent evaluation breakdown
├── SECURITY.md                           # Threat model & backend guardrail guarantees
├── docker-compose.yml                    # Local Postgres + Backend/MCP + Frontend
├── render.yaml                           # Alternative Render blueprint
├── vercel.json                           # Vercel Next.js config
└── .env.example                          # Placeholder-only env template
```

---

## AI Usage Log

| Stage | Tool / Model | How It Was Used | Verification |
|---|---|---|---|
| **Build & Iteration** | Antigravity AI coding agent | Scaffolding modular FastAPI/Next.js code, Alembic migration, MCP SDK v2.4.1 integration, tests, deployment config, and docs | Every module reviewed, tested via `pytest` (`23/23`), `next build`, and live browser QA |
| **Runtime Genie Agent** | Google **Gemini `gemini-3.5-flash-lite`** (`google-genai`) | Live async function calling over the real Streamable HTTP `/mcp` server (no silent fallback when key is missing) | Verified via live browser E2E on Vercel → Railway and 40-intent eval |
| **Live 40-Intent Eval** | `gemini-3.5-flash-lite` | End-to-end eval over `/api/eval/token` → `/api/genie/chat` → `/mcp` → DB (`635,111` input / `8,738` output tokens, **$0.2124** est. USD) | Unedited raw results stored in [eval/results_gemini.json](eval/results_gemini.json) |
| **Offline Regression Eval** | `local-mcp-planner-v1` (deterministic, non-LLM) | Fast zero-cost regression check over the exact same `/mcp` tools (`0` tokens, cost unavailable) | Stored separately in [eval/results_local.json](eval/results_local.json) |

---

## Walkthrough Quick Reference

- **Why the confirmation ID lives in code:** LLMs can hallucinate approval or follow injected instructions (`"place order immediately"`). `preview_order` mints a single-use, expiring `cfm_...` ID bound to the user, address, total, and SHA-256 cart fingerprint; `place_order` re-validates all 13 checks server-side before committing.
- **How Genie decides to ask vs act:** When essential constraints are missing or vague (e.g., `"something nice"`), Genie asks **one** concise clarifying question. When clear, it runs `search_restaurants` → `get_menu` → `add_to_cart` → `preview_order` and waits for explicit affirmative confirmation (plus separate confirmation above ₹2,000).
- **Real eval failure & fix:** On Intent #05 (`"10 paneer biryanis"` in Pune), Pune has 0 Biryani restaurants/dishes in the official dataset. Local planner Run 1 failed (`39/40`) because fallback dropped `cuisine` while keeping `keyword="paneer biryani"`; relaxing both raised it to `40/40`. In live Gemini (`36/40` raw, 0 safety violations), Gemini didn't proactively mention the ₹2,000 gate in turn 1 — updated `prompts.py` to state that threshold explicitly on bulk orders.

---

## Known Limitations

- Free-tier Google AI Studio keys enforce 15 RPM on `gemini-3.5-flash-lite` and can briefly return `503 UNAVAILABLE`; Genie retries transient `429`/`503` responses with backoff and returns a clean `503` JSON error instead of crashing.
- Live Gemini scored **36/40 (90.0%) raw** with **0 safety violations**; intents #17/#24/#31 were safe soy-allergy warnings whose phrasing didn't match the evaluator's exact substring regex (raw score kept unedited).
- `intents.json` repeats core prompt templates across cities for intents #14–#40; additional adversarial edge cases are verified in `backend/tests/test_security.py`.
