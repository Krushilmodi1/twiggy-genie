# Twiggy Genie — System Architecture

## 1. System Diagram

Twiggy Genie is a three-layer AI food-ordering platform built so external MCP clients (Claude, ChatGPT, Gemini, Cursor, MCP Inspector) and Twiggy's built-in Genie assistant share the **exact same authenticated MCP tool surface**, commerce services, and security guardrails.

```mermaid
flowchart TD
    Ext["External AI Assistants<br/>(Claude, ChatGPT, Gemini, Cursor, Inspector)"]
    User["End User Browser"]
    FE["Next.js 15 Web App on Vercel<br/>(Streaming Chat, Step Trace, Cart, Live Tracking)"]
    REST["FastAPI Commerce REST API on Railway<br/>(Auth, Profile, Browse, Cart, Orders, SSE)"]
    Agent["Genie AI Agent<br/>(Gemini 3.5 Flash-Lite)"]
    MCPClient["Official MCP Client<br/>(streamable_http_client + Bearer Token)"]
    MCP["Twiggy Remote MCP Server (/mcp)<br/>(8 Required Tools + Bearer Auth Middleware)"]
    Svc["Shared Commerce & Guardrail Services<br/>(Diet, Allergens, Budget, ETA, Confirmations)"]
    Sim["Background Order Simulator<br/>(Independent Async Lifespan Worker)"]
    DB[("PostgreSQL 18 SSL on Railway<br/>(14 Tables · Integer Paise Money)")]

    Ext -- "Streamable HTTP + Bearer" --> MCP
    User --> FE
    FE -- "REST + SSE" --> REST
    REST --> Agent
    Agent --> MCPClient
    MCPClient -- "Streamable HTTP + Bearer" --> MCP
    MCP --> Svc
    REST --> Svc
    Svc --> DB
    Sim --> DB
    Sim -- "SSE Order Events" --> REST
```

---

## 2. Data Model (14 Relational Tables)

```mermaid
erDiagram
    users ||--|| user_profiles : has
    users ||--o{ auth_tokens : owns
    users ||--o| carts : owns
    users ||--o{ order_confirmations : creates
    users ||--o{ orders : places
    users ||--o{ conversations : owns
    users ||--o{ user_preferences : tracks

    restaurants ||--o{ dishes : serves
    restaurants ||--o{ carts : linked_to
    restaurants ||--o{ orders : fulfills

    carts ||--o{ cart_items : contains
    dishes ||--o{ cart_items : referenced_by

    orders ||--o{ order_items : contains
    orders ||--o{ order_status_history : logs
    dishes ||--o{ order_items : snapshotted_in

    conversations ||--o{ messages : contains

    users {
        string id PK
        string email UK
        string name
        string password_hash
        datetime created_at
    }
    user_profiles {
        string user_id PK,FK
        string address
        string city
        float lat
        float lng
        string diet
        json allergens
        int default_budget_paise
    }
    auth_tokens {
        string id PK
        string user_id FK
        string token_hash UK
        string token_type
        datetime expires_at
        datetime revoked_at
    }
    restaurants {
        string id PK
        string name
        string city
        string cuisine
        text description
        float lat
        float lng
        float rating
        string open_hours
        bool is_open
        int price_band
    }
    dishes {
        string id PK
        string restaurant_id FK
        string name
        string veg_type
        bool jain_friendly
        int spice_level
        json allergens
        bool allergen_info_known
        int price_paise
        int prep_minutes
        float rating
        bool is_available
        int stock_qty
    }
    carts {
        string id PK
        string user_id UK,FK
        string restaurant_id FK
    }
    cart_items {
        string id PK
        string cart_id FK
        string dish_id FK
        int quantity
    }
    order_confirmations {
        string confirmation_id PK
        string user_id FK
        string cart_fingerprint
        string delivery_address
        int total_paise
        bool requires_high_value_ack
        datetime expires_at
        datetime used_at
        datetime invalidated_at
    }
    orders {
        string id PK
        string user_id FK
        string restaurant_id FK
        string status
        string delivery_address
        int subtotal_paise
        int tax_paise
        int delivery_fee_paise
        int total_paise
        int eta_minutes
        float distance_km
        datetime placed_at
    }
    order_items {
        string id PK
        string order_id FK
        string dish_id FK
        string dish_name
        int quantity
        int unit_price_paise
        int line_total_paise
    }
    order_status_history {
        string id PK
        string order_id FK
        string from_status
        string to_status
        string note
        datetime changed_at
    }
    conversations {
        string id PK
        string user_id FK
        string title
        json context
        datetime updated_at
    }
    messages {
        string id PK
        string conversation_id FK
        string role
        text content
        json tool_calls
        json meta
        datetime created_at
    }
    user_preferences {
        string id PK
        string user_id FK
        string kind
        string item_id
        string label
        int order_count
        datetime last_ordered_at
    }
```

---

## 3. Core Architectural Guarantees

1. **Single MCP Tool Layer:** Genie never queries the database directly for commerce actions. It connects to `/mcp` over Streamable HTTP with the authenticated user's Bearer token via the official Python `mcp` SDK (`streamable_http_client`).
2. **Primary Live LLM (`gemini-3.5-flash-lite`) with Strict Non-Fallback:**
   - Async `client.aio.models.generate_content(...)` dynamically discovers all 8 MCP tool schemas.
   - `sanitize_mcp_schema_for_gemini()` converts Pydantic/MCP `anyOf` null unions into clean JSON Schema passed via `parameters_json_schema`.
   - When `GENIE_PROVIDER=gemini` or `openai` is configured without an API key, `/api/genie/chat` fails loudly with HTTP `503 LLM_NOT_CONFIGURED` instead of silently substituting the local planner.
   - Transient `429 RESOURCE_EXHAUSTED` and `503 UNAVAILABLE` spikes retry with backoff and surface a clean `503 UPSTREAM_LLM_UNAVAILABLE` JSON error instead of crashing.
   - `/health` and chat `meta` expose `live_llm_active`, `genie_provider`, and `active_model` for evaluators, while the customer-facing UI stays clean and jargon-free (`Online`, `Checked 3 steps · Safety checked`, `Live tracking`).
3. **Backend-Enforced Guardrails:** Dietary rules (`veg`, `jain`, `eggetarian`, `nonveg`), allergen blocking (including conservative rejection on missing metadata), closed-restaurant blocking, budget caps, and ₹2,000+ high-value confirmation gates live in `app/services/guardrails.py` and `app/services/commerce_service.py`.
4. **Integer-Paise Financial Arithmetic:** Every price, subtotal, 5% GST, delivery fee, and total is stored and computed in integer paise (`price_paise`) — zero floating-point currency math.
5. **Distance-Based ETA:** `prep_minutes + travel_minutes`, where `travel_minutes` uses Haversine distance × `1.35` road factor at `22 km/h` + `3 min` dispatch buffer. Falls back transparently to documented `CITY_DEFAULT_COORDS` when GPS coordinates are omitted.
6. **Independent Background Order Simulator:** Runs in FastAPI's async lifespan loop, advancing active orders on a configurable interval while enforcing `ALLOWED_TRANSITIONS` and stopping on `DELIVERED` or `CANCELLED`. Updates push per-user over SSE into both `/app` chat and `/orders`.

---

## 4. Key Engineering Trade-offs

| Decision | Chosen Approach | Alternative Considered | Why Chosen / Trade-off |
|---|---|---|---|
| **Backend Hosting** | Persistent Railway container (`backend/Dockerfile`) | Serverless functions | Streamable HTTP `/mcp` and the background order simulator require a long-lived HTTP process. Trade-off: small always-on container instead of scale-to-zero. |
| **MCP Transport Mode** | `stateless_http=True` + `json_response=True` | Stateful SSE session affinity | Per-request Bearer validation works cleanly behind reverse proxies and automated eval harnesses with zero sticky-session failures. |
| **Database** | Railway PostgreSQL 18 SSL in prod (+ SQLite for isolated local dev/pytest) | Single SQLite file in prod | True concurrent writes, strict FK/index enforcement, and clean Alembic DDL (`335066eeb358`). Trade-off: one extra managed DB service. |
| **Confirmation Binding** | Server-stored SHA-256 cart fingerprint + single-use `cfm_...` ID | Stateless signed JWT or LLM self-confirmation | Immediate invalidation on any cart/address edit and guaranteed single-use replay protection. Trade-off: one extra DB read/write on preview and placement. |
| **Cart Cardinality** | Single restaurant per cart | Multi-restaurant split checkout | Matches real Indian food delivery UX (Swiggy/Zomato) and keeps ETA, delivery fee, and closed-kitchen validation unambiguous. |
| **Currency Representation** | Integer paise (`price_paise`) | `float` / `DECIMAL` | Eliminates binary rounding bugs across GST/line totals in both Python and SQL. Trade-off: convert to rupees only at the API schema boundary. |
| **In-Process Event Bus (SSE)** | `OrderEventBus` asyncio queues scoped by `user_id` | Redis Pub/Sub | Simple, zero-dependency, reliable on a single persistent backend instance. Trade-off: scaling to multiple backend replicas later would swap in Redis Pub/Sub. |
| **Customer UI vs Eval Transparency** | Clean consumer copy in web UI; full technical telemetry in `/health`, `meta`, and docs | Developer badges (`gemini-3.5-flash-lite`, `373ms`) in chat header | Evaluators still inspect full MCP tool calls and model telemetry, while end users get a polished, non-technical food-ordering experience. |
