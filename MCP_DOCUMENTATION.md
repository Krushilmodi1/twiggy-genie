# Twiggy Remote MCP Server Documentation

- **Transport:** Streamable HTTP (`stateless_http=True`, `json_response=True`)
- **Endpoint:** `POST /mcp` (also accepts `/mcp/` without 307 redirect)
- **Authentication:** `Authorization: Bearer <token>` required on every request (`401 Unauthorized` when missing, invalid, expired, or revoked)
- **SDK:** Official Python MCP SDK (`mcp` v2.x `MCPServer`)

## Obtaining a Bearer Token

```bash
curl -s -X POST http://127.0.0.1:8000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanuts"],"city":"Bengaluru","budget":500}'
```

Response:
```json
{
  "token": "twg_eval_..."
}
```

## Connecting with MCP Inspector

1. Start the backend server (`uvicorn app.main:app --host 127.0.0.1 --port 8000`).
2. Launch MCP Inspector:
   ```bash
   npx @modelcontextprotocol/inspector
   ```
3. Configure connection:
   - **Transport Type:** Streamable HTTP
   - **URL:** `http://127.0.0.1:8000/mcp`
   - **Authentication / Header:** `Authorization: Bearer <your_token>`
4. Click **Connect** and run **List Tools** to verify all 8 tools appear.

## Connecting from Claude / Cursor / Custom Clients

Example MCP JSON config:
```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "http://127.0.0.1:8000/mcp",
      "headers": {
        "Authorization": "Bearer <your_token>"
      }
    }
  }
}
```

## Exposed Tools (Exact Set of 8)

| # | Tool | Key Inputs | Description |
|---|------|------------|-------------|
| 1 | `search_restaurants` | `city?`, `cuisine?`, `diet?`, `max_budget?`, `min_rating?`, `max_eta_minutes?`, `min_spice?`, `max_spice?`, `keyword?`, `open_only?` | Discover restaurants filtered against the authenticated user's profile. Includes distance-based ETA and untrusted-data framing. |
| 2 | `get_menu` | `restaurant_id`, `diet?`, `min_price?`, `max_price?`, `min_spice?`, `max_spice?`, `only_safe_for_user?` | Retrieve restaurant dishes annotated with `safe_for_user` and `safety_note`. |
| 3 | `add_to_cart` | `dish_id`, `quantity=1`, `confirm_budget_override=false` | Validate open status, diet, Jain, allergens, stock, single-restaurant rule, and budget before adding to cart. |
| 4 | `view_cart` | *(none)* | Return cart items, subtotal, 5% GST, delivery fee, total, ETA, and warnings. |
| 5 | `preview_order` | *(none)* | Generate complete order summary and issue a single-use, time-limited `confirmation_id` (`cfm_...`). |
| 6 | `place_order` | `confirmation_id`, `high_value_confirmed=false` | Re-validate all 13 security/integrity checks, consume confirmation ID, decrement stock, and create order. |
| 7 | `track_order` | `order_id` | Return status and history for an order owned by the authenticated user. |
| 8 | `cancel_order` | `order_id`, `reason?` | Cancel an owned order if in `PLACED` or `ACCEPTED` status. |

## Verification Results

Verified programmatically via live HTTP + official `mcp` 2.4.1 `streamable_http_client` in `backend/tests/test_mcp.py` and `backend/tests/test_gemini_integration.py`:

- Missing or invalid `Authorization: Bearer <token>` → HTTP `401 Unauthorized` (`WWW-Authenticate: Bearer`).
- `POST /mcp` responds directly with HTTP `200 OK` / `202 Accepted` (no 307 trailing-slash redirect).
- Exact 8 tools discovered dynamically via `session.list_tools()`:
  `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.
- All 8 tool schemas sanitize cleanly for Gemini `FunctionDeclaration(parameters_json_schema=...)`.
- Full order flow verified over `/mcp`: `search_restaurants` → `get_menu(R001)` → `add_to_cart(D0001)` → `view_cart` → invalid `place_order` rejected → `preview_order` → `place_order(confirmation_id)` → `track_order` → `cancel_order`.
- Multi-user isolation verified: User 2 cannot view User 1's cart, orders, or confirmations.

## Example Tool Call via HTTP

```bash
curl -s -X POST http://127.0.0.1:8000/mcp \
  -H "Authorization: Bearer <your_token>" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "get_menu",
      "arguments": {"restaurant_id": "R001"}
    }
  }'
```
