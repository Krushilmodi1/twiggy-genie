# Twiggy Genie — REST API Documentation

Base URL (local): `http://127.0.0.1:8000`
Interactive OpenAPI docs: `http://127.0.0.1:8000/docs`

All protected endpoints expect:
```http
Authorization: Bearer <token>
```

## Authentication & Mandatory Eval Endpoint

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/auth/register` | Public | Register a new user with diet, allergens, city, address, and default budget. |
| `POST` | `/api/auth/login` | Public | Authenticate with email/password and receive a JWT bearer token. |
| `GET` | `/api/auth/me` | Bearer | Retrieve the authenticated user's profile. |
| `POST` | `/api/auth/logout` | Bearer | Revoke the current token immediately. |
| `POST` | `/api/eval/token` | Public | **Mandatory eval endpoint.** Creates a fresh isolated user + profile on every call and returns `{"token": "..."}`. |

### `POST /api/eval/token`
Request:
```json
{
  "diet": "veg",
  "allergens": ["peanuts"],
  "city": "Ahmedabad",
  "budget": 500
}
```
Allowed `diet` values: `veg`, `jain`, `eggetarian`, `nonveg`.
Allergen names are automatically normalized (e.g. `peanuts` → `peanut`, `tree nuts` → `tree_nut`).

Response (`200 OK`):
```json
{
  "token": "twg_eval_..."
}
```

## Profile & Memory

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/profile` | Bearer | Fetch authenticated user's profile. |
| `PUT` | `/api/profile` | Bearer | Update name, address, city, coordinates, diet, allergens, or default budget. |
| `GET` | `/api/profile/preferences` | Bearer | Fetch user-specific frequent restaurants, dishes, and cuisines. |

## Restaurants & Menus

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/restaurants` | Optional | Filter by `city`, `cuisine`, `diet`, `max_budget`, `min_rating`, `max_eta_minutes`, `min_spice`, `max_spice`, `q`, `open_only`. |
| `GET` | `/api/restaurants/{id}` | Optional | Get restaurant details, distance-based ETA, and untrusted-data flag. |
| `GET` | `/api/restaurants/{id}/menu` | Optional | Filter by `diet`, `min_price`, `max_price`, `min_spice`, `max_spice`, `only_safe`. |

## Cart & Orders

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/cart` | Bearer | Retrieve synchronized user cart with GST, delivery fee, ETA, and warnings. |
| `POST` | `/api/cart/items` | Bearer | Add `{dish_id, quantity, confirm_budget_override}`. Enforces open status, diet, allergens, stock, budget. |
| `PATCH` | `/api/cart/items/{id}` | Bearer | Update `{quantity, confirm_budget_override}` (`0` removes item). |
| `DELETE` | `/api/cart/items/{id}` | Bearer | Remove a line item. |
| `DELETE` | `/api/cart` | Bearer | Clear cart and invalidate pending previews. |
| `GET` | `/api/orders` | Bearer | List authenticated user's orders. |
| `POST` | `/api/orders/preview` | Bearer | Validate cart and generate a single-use `confirmation_id`. |
| `POST` | `/api/orders/place` | Bearer | Place order with `{confirmation_id, high_value_confirmed}`. |
| `GET` | `/api/orders/{id}` | Bearer | Track owned order with status history. |
| `POST` | `/api/orders/{id}/cancel` | Bearer | Cancel order if `PLACED` or `ACCEPTED`. |
| `GET` | `/api/orders/events/stream` | Bearer / `?token=` | Live SSE stream of order status transitions for the authenticated user. |

## Genie AI Agent & Conversations

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/conversations` | Bearer | List user's conversations. |
| `GET` | `/api/conversations/{id}/messages` | Bearer | Fetch messages + sanitized MCP tool traces. |
| `DELETE` | `/api/conversations/{id}` | Bearer | Delete a conversation. |
| `POST` | `/api/genie/chat` | Bearer | Synchronous Genie chat turn (calls real `/mcp` server). |
| `POST` | `/api/genie/chat/stream` | Bearer | SSE streaming chat emitting `status`, `tool_call`, `conversation`, `token`, `done`, `error`. |

## System

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/health` | Public | Returns service status, dataset counts (120/3,000), active provider, and MCP path. |
