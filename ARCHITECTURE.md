# Twiggy Genie — System Architecture

## Overview

Twiggy Genie is a three-layer AI food-ordering platform built so external MCP clients (Claude, ChatGPT, Gemini, Cursor, MCP Inspector) and Twiggy's built-in Genie assistant share the **exact same authenticated MCP tool surface**, business logic, and security guardrails.

```mermaid
flowchart TD
    Ext["External AI Assistants<br/>(Claude / ChatGPT / Gemini / Cursor / Inspector)"]
    User["End User Browser"]
    FE["Next.js Web App<br/>(Streaming Chat, Tool Trace, Cart, Live Tracking)"]
    Agent["Genie AI Agent<br/>(Gemini / OpenAI / Local MCP Planner)"]
    MCPClient["Official MCP Client<br/>(Streamable HTTP + Bearer Token)"]
    MCP["Twiggy Remote MCP Server (/mcp)<br/>(8 Required Tools + Bearer Auth Middleware)"]
    REST["Twiggy Commerce REST API<br/>(Auth, Profile, Browse, Cart, Orders, SSE)"]
    Svc["Shared Commerce & Guardrail Services<br/>(diet, allergen, budget, ETA, confirmations)"]
    Sim["Background Order Simulator<br/>(PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED)"]
    DB[("PostgreSQL / SQLite DB<br/>(Integer Paise Money, 14 Relational Tables)")]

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
    Sim -- "SSE Events" --> REST
```

## Key Architectural Guarantees

1. **Single MCP Tool Layer**: Genie never accesses the database directly for commerce actions. It connects over Streamable HTTP to `/mcp` using the authenticated user's Bearer token and the official Python `mcp` SDK (`streamable_http_client`).
2. **Primary Live LLM Mode (Gemini) with No Silent Fallback**:
   - Genie uses **Gemini (`gemini-2.5-flash`)** as its primary LLM via async `client.aio.models.generate_content(...)` with dynamic discovery of all 8 MCP tool schemas.
   - `sanitize_mcp_schema_for_gemini()` converts Pydantic/MCP `anyOf` nullable unions into Gemini-compatible JSON Schema passed via `parameters_json_schema`.
   - When `GENIE_PROVIDER=gemini` (production default in `render.yaml`) or `openai` is set without an API key, the backend raises HTTP `503 LLM_NOT_CONFIGURED` rather than silently falling back to the local planner.
   - `/health`, every chat message `meta`, and the Genie UI header badge explicitly report `live_llm_active` (`true`/`false`), `genie_provider`, and `active_model`.
3. **Backend-Enforced Security**: Dietary compatibility (`veg`, `jain`, `eggetarian`, `nonveg`), allergen blocking (including conservative rejection when allergen metadata is missing), closed-restaurant rejection, budget caps, and ₹2,000+ high-value confirmation gates execute strictly inside `app/services/guardrails.py` and `app/services/commerce_service.py`.
4. **Integer-Paise Financial Arithmetic**: All prices, subtotals, GST (5%), delivery fees, and totals are stored and computed in integer paise (`price_paise`) — never floating-point currency math.
5. **PostgreSQL-Ready Schema & Migrations**: `config.py` normalizes `postgres://` and `postgresql://` URLs to `postgresql+psycopg2://` automatically. `psycopg2-binary` is installed and verified, and the real 14-table Alembic initial migration (`335066eeb358_initial_schema.py`) generates clean PostgreSQL DDL.
6. **Distance-Based ETA**: Delivery ETA is `prep_minutes + travel_minutes`, where `travel_minutes` uses Haversine distance × 1.35 road factor at 22 km/h urban courier speed + 3-minute dispatch buffer. When exact user coordinates are missing, a documented city-center fallback (`CITY_DEFAULT_COORDS`) is used.
7. **Independent Background Order Simulator**: Runs in FastAPI's async lifespan loop, advancing active orders on a configurable interval while enforcing strict state-machine transitions (`ALLOWED_TRANSITIONS`) and stopping on `DELIVERED` or `CANCELLED`. Updates stream to owners via SSE.

## Database Entities (14 Tables)

- `users` & `user_profiles` — Account identity, city, coordinates, diet, allergens, default budget (paise).
- `auth_tokens` — SHA-256 hashed opaque eval tokens and JWT `jti` entries for instant logout/revocation.
- `restaurants` & `dishes` — Official dataset (`R001`–`R120`, `D0001`–`D3000`), preserving original descriptions and exact IDs.
- `carts` & `cart_items` — Per-user single-restaurant cart with live dish price synchronization.
- `order_confirmations` — Cryptographically random `cfm_...` tokens bound to user, cart fingerprint, address, total, expiry, single-use consumption, and high-value acknowledgement.
- `orders`, `order_items`, `order_status_history` — Immutable order snapshot and auditable lifecycle log.
- `conversations` & `messages` — Per-user multi-turn Genie chat history, context state, and sanitized MCP tool traces.
- `user_preferences` — User-scoped frequency memory of ordered restaurants, dishes, and cuisines.
