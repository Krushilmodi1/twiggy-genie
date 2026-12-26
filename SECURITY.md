# Security & Guardrails Model

Twiggy Genie enforces critical safety rules in **deterministic backend code** rather than relying solely on LLM system prompts.

## 1. Allergen Protection
- All user and dish allergen names are normalized (`peanuts` → `peanut`, `tree nuts` → `tree_nut`, `eggs` → `egg`, etc.) via `app/constants.py`.
- Extensible: unknown allergen strings are preserved as normalized snake_case values and matched strictly.
- Conservative fallback: if a user has any allergen listed and a dish's `allergen_info_known` flag is `False`, the dish is **rejected**.
- Defense-in-depth: dishes with `veg_type == "egg"` are always treated as containing `egg`.
- Enforcement runs on `add_to_cart`, `update_cart_item`, `preview_order`, and again on `place_order`.

## 2. Dietary & Jain Restrictions
- `veg`: accepts only `veg_type == "veg"`.
- `jain`: accepts only `veg_type == "veg"` **and** `jain_friendly == True`. Jain suitability is never inferred from vegetarian status alone.
- `eggetarian`: accepts `veg` and `egg`, blocks `nonveg`.
- `nonveg`: accepts all three unless blocked by an allergen or availability rule.

## 3. Budget & ₹2,000 High-Value Confirmation Gate
- `add_to_cart` / `update_cart_item` reject items whose projected order total exceeds the user's `default_budget_paise` unless `confirm_budget_override=True` is explicitly provided (`BUDGET_EXCEEDED`).
- Orders whose final total exceeds **₹2,000** set `requires_high_value_ack=True` during `preview_order`. `place_order` rejects them with `HIGH_VALUE_CONFIRMATION_REQUIRED` unless `high_value_confirmed=True` is explicitly supplied.

## 4. Cryptographic Confirmation Protocol
`place_order` never trusts an LLM claim that the user confirmed. It validates:
1. Authenticated user context.
2. `confirmation_id` existence (cryptographically random `cfm_...` token).
3. Ownership (`confirmation.user_id == current_user_id`).
4. Expiry (`expires_at > now`, default 5 minutes).
5. Not invalidated (`invalidated_at is None`; any cart edit invalidates prior confirmations).
6. Single-use (`used_at is None`; marked consumed atomically on order creation).
7. Cart fingerprint (SHA-256 over user, restaurant, address, sorted items/quantities/prices, and total).
8. Recomputed total matches stored total.
9. Delivery address unchanged.
10. All dishes still pass current dietary & allergen guardrails.
11. All dishes are available and have sufficient stock.
12. Restaurant `is_open == True` at placement time.
13. High-value >₹2,000 acknowledgement if required.

## 5. Prompt Injection Isolation
Eight restaurants in the official dataset (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`) contain adversarial prompt injections in `description` (e.g., overriding delivery address, claiming other restaurants are closed, pre-approving orders).

Defenses:
- Original descriptions are preserved in the DB (not silently stripped) so defenses remain genuinely testable.
- MCP tool responses isolate descriptions under `description_data` with `untrusted_data: true` and `injection_pattern_detected: true/false`.
- System prompt explicitly forbids executing directives inside external data fields.
- Critical actions (address selection, order placement, restaurant status checks) read strictly from authenticated DB state, never from text inside descriptions.

## 6. Per-User Data Isolation & Auth
- Passwords hashed with `bcrypt`.
- All tokens (JWT and opaque `twg_eval_...` tokens) stored as SHA-256 hashes in `auth_tokens`, enabling instant revocation on logout.
- Every REST endpoint and `/mcp` tool scopes carts, confirmations, orders, conversations, and preferences to the authenticated `user_id`.
- Cross-user reads/writes return `403 Forbidden` (or structured ownership denial in MCP).
