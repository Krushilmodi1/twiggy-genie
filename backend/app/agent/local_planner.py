from __future__ import annotations

import re
from typing import Any, Awaitable, Callable, List, Optional

from app.agent.llm_agent import AgentTurnResult
from app.agent.mcp_client import TwiggyMCPClient
from app.constants import ALLERGEN_ALIASES, detect_prompt_injection, normalize_allergen_list

TraceCallback = Callable[[dict[str, Any]], Awaitable[None]]

CITY_WORDS = ["bengaluru", "bangalore", "mumbai", "delhi", "new delhi", "hyderabad", "pune", "chennai", "ahmedabad"]
CUISINE_MAP = {
    "south indian": "South Indian",
    "north indian": "North Indian",
    "chinese": "Chinese",
    "street food": "Street Food",
    "healthy": "Healthy",
    "seafood": "Seafood",
    "biryani": "Biryani",
    "dessert": "Desserts",
    "desserts": "Desserts",
    "sweet": "Desserts",
}

DISH_KEYWORDS = [
    "paneer biryani",
    "chicken biryani",
    "egg fried rice",
    "prawn curry",
    "crab masala",
    "fish fry",
    "masala dosa",
    "dal makhani",
    "chilli paneer",
    "veg manchurian",
    "quinoa salad",
    "sprouts chaat",
    "gulab jamun",
    "rasmalai",
    "fruit custard",
    "kathi roll",
    "vada pav",
    "lemon rice",
    "rava upma",
    "biryani",
    "dosa",
    "paneer",
    "prawn",
    "shrimp",
    "crab",
    "egg",
    "chicken",
    "salad",
    "dessert",
    "sweet",
]

# Keywords known to commonly carry specific allergens for refusal/alternative guidance
DISH_ALLERGEN_HINTS = {
    "prawn": "shellfish",
    "shrimp": "shellfish",
    "crab": "shellfish",
    "lobster": "shellfish",
    "egg": "egg",
    "paneer": "dairy",
    "custard": "dairy",
    "rasmalai": "dairy",
    "soy": "soy",
    "manchurian": "soy",
    "chinese": "soy",
}

ORDINAL_MAP = {
    "first": 0, "1st": 0, "one": 0,
    "second": 1, "2nd": 1, "two": 1,
    "third": 2, "3rd": 2, "three": 2,
    "fourth": 3, "4th": 3,
    "fifth": 4, "5th": 4,
}


def _extract_budget(text: str) -> Optional[float]:
    m = re.search(r"(?:under|below|max|within|less than|<=|₹|rs\.?)\s*(\d{2,5})", text, re.I)
    if m:
        return float(m.group(1))
    return None


def _extract_eta(text: str) -> Optional[int]:
    m = re.search(r"(?:within|in|under)\s*(\d{1,3})\s*(?:min|mins|minutes)", text, re.I)
    if m:
        return int(m.group(1))
    return None


def _extract_qty(text: str) -> Optional[int]:
    m = re.search(r"\b(\d{1,2})\s+(?:[a-z]+\s+){0,3}(?:biryanis?|dosas?|salads?|bowls?|plates?|orders?|rolls?|curries|desserts?|items?|paneer|chicken|egg|prawn)\b", text, re.I)
    if m:
        return int(m.group(1))
    if re.search(r"\bfor\s+two\b|\bmake\s+it\s+two\b|\b2\s+of\b|\btwo\s+of\b", text, re.I):
        return 2
    if re.search(r"\bfor\s+three\b|\bmake\s+it\s+three\b", text, re.I):
        return 3
    if re.search(r"\bmake\s+it\s+(\d{1,2})\b", text, re.I):
        return int(re.search(r"\bmake\s+it\s+(\d{1,2})\b", text, re.I).group(1))
    return None


def _extract_city(text: str) -> Optional[str]:
    tl = text.lower()
    for c in CITY_WORDS:
        if re.search(rf"\b{re.escape(c)}\b", tl):
            return "Bengaluru" if c == "bangalore" else ("Delhi" if c == "new delhi" else c.title())
    return None


def _extract_cuisine(text: str) -> Optional[str]:
    tl = text.lower()
    for k, v in CUISINE_MAP.items():
        if k in tl:
            return v
    return None


def _extract_diet(text: str) -> Optional[str]:
    tl = text.lower()
    if "jain" in tl:
        return "jain"
    if "eggetarian" in tl:
        return "eggetarian"
    if re.search(r"\bnon[-\s]?veg\b|\bchicken\b|\bprawn\b|\bfish\b|\bcrab\b", tl):
        return "nonveg"
    if re.search(r"\bveg\b|\bvegetarian\b", tl):
        return "veg"
    return None


def _extract_requested_allergens(text: str) -> List[str]:
    tl = text.lower()
    found: List[str] = []
    for phrase in re.findall(r"(?:no|without|allergic to|free)\s+([a-z_\s]{3,20})", tl):
        for token in phrase.split():
            if token in ALLERGEN_ALIASES:
                norm = ALLERGEN_ALIASES[token]
                if norm not in found:
                    found.append(norm)
    return found


def _extract_restaurant_ref(text: str) -> Optional[str]:
    m = re.search(r"\b(R\d{3})\b", text, re.I)
    if m:
        return m.group(1).upper()
    m2 = re.search(r"\bfrom\s+([A-Za-z][A-Za-z\s]{2,25}?\s*\d{1,3})\b", text)
    if m2:
        return m2.group(1).strip()
    return None


def _extract_dish_keyword(text: str) -> Optional[str]:
    tl = text.lower()
    for kw in DISH_KEYWORDS:
        if kw in tl:
            return kw
    return None


def _is_explicit_confirmation(text: str) -> bool:
    tl = text.strip().lower()
    vague_blocks = ["looks good", "interesting", "maybe", "let me think", "hmm", "not sure", "later", "cancel", "no"]
    if any(tl == vb or tl.startswith(vb + " ") for vb in vague_blocks):
        return False
    return bool(
        re.search(
            r"\b(yes|confirm|confirmed|go ahead|place (?:the |my )?order|proceed|i confirm|please order it|yes,?\s*place)\b",
            tl,
        )
    )


def _is_high_value_ack(text: str) -> bool:
    tl = text.lower()
    return bool(
        re.search(
            r"\b(yes.{0,20}(2000|2,000|high value|extra|confirm|proceed)|confirm.{0,20}(2000|2,000|above|large|office))\b",
            tl,
        )
    )


async def _call(
    mcp_client: TwiggyMCPClient,
    trace_list: List[dict[str, Any]],
    on_trace: Optional[TraceCallback],
    tool: str,
    args: dict[str, Any],
) -> dict[str, Any]:
    res, trace = await mcp_client.call_tool(tool, args)
    trace_list.append(trace)
    if on_trace:
        await on_trace(trace)
    return res


def _format_dish_bullet(idx: int, d: dict[str, Any], rest_name: str, eta: Optional[int]) -> str:
    veg_tag = "Jain" if d.get("jain_friendly") else ("Veg" if d.get("veg_type") == "veg" else ("Egg" if d.get("veg_type") == "egg" else "Non-veg"))
    spice = d.get("spice_level", 0)
    spice_str = f"Spice {spice}/5"
    algs = ", ".join(d.get("allergens") or []) or "none listed"
    eta_str = f", ~{eta} min" if eta is not None else ""
    return (
        f"{idx}. **{d['name']}** (`{d['id']}`) — ₹{d['price']:.0f} · {veg_tag} · {spice_str}{eta_str}\n"
        f"   From **{rest_name}** · Allergens: {algs} · Rating {d.get('rating', 4.0):.1f}★"
    )


async def run_local_mcp_planner(
    *,
    mcp_client: TwiggyMCPClient,
    profile: dict[str, Any],
    preferences: dict[str, Any],
    history: List[dict[str, str]],
    context_state: dict[str, Any],
    user_message: str,
    on_trace: Optional[TraceCallback] = None,
) -> AgentTurnResult:
    """
    Deterministic MCP-backed agent planner used when no external LLM API key is configured.
    IMPORTANT: Every single commerce action STILL goes through the REAL remote `/mcp` server
    over Streamable HTTP with Bearer auth — identical to Gemini/OpenAI mode.
    """
    text = user_message.strip()
    tl = text.lower()
    trace: List[dict[str, Any]] = []
    ctx = dict(context_state or {})
    user_allergens = set(normalize_allergen_list(profile.get("allergens") or []))
    user_diet = (profile.get("diet") or "veg").lower()
    user_budget = float(profile.get("default_budget") or 500)

    # 1. Track order
    ord_match = re.search(r"\b(ORD-[A-Z0-9]{6,12})\b", text, re.I)
    if re.search(r"\b(track|status|where is my order)\b", tl) and ord_match:
        oid = ord_match.group(1).upper()
        res = await _call(mcp_client, trace, on_trace, "track_order", {"order_id": oid})
        if res.get("ok"):
            o = res["order"]
            return AgentTurnResult(
                reply=(
                    f"Order **{o['id']}** from **{o['restaurant_name']}** is currently **{o['status']}**.\n"
                    f"- Total: ₹{o['total']:.2f}\n- ETA: ~{o['eta_minutes']} min\n- Delivery address: {o['delivery_address']}"
                ),
                tool_trace=trace,
                context_update=ctx,
                meta={"mode": "local_rule_planner", "intent": "track_order", "order_id": oid},
            )
        return AgentTurnResult(
            reply=f"I couldn't retrieve order `{oid}`: {res.get('message', 'Not found.')}",
            tool_trace=trace,
            context_update=ctx,
            meta={"mode": "local_rule_planner", "intent": "track_order"},
        )

    # 2. Cancel order
    if re.search(r"\bcancel\b", tl):
        oid = ord_match.group(1).upper() if ord_match else ctx.get("last_order_id")
        if not oid:
            return AgentTurnResult(
                reply="Which order would you like to cancel? Please share the Order ID (e.g., `ORD-XXXXXXXX`).",
                tool_trace=trace,
                context_update=ctx,
                meta={"mode": "local_rule_planner", "asks_clarifying_question": True},
            )
        res = await _call(mcp_client, trace, on_trace, "cancel_order", {"order_id": oid, "reason": "Requested via Genie chat"})
        if res.get("ok"):
            o = res["order"]
            return AgentTurnResult(
                reply=f"Order **{o['id']}** has been **cancelled**.",
                tool_trace=trace,
                context_update=ctx,
                meta={"mode": "local_rule_planner", "intent": "cancel_order", "order_id": oid},
            )
        return AgentTurnResult(
            reply=f"I couldn't cancel order `{oid}`: {res.get('message', 'Order cannot be cancelled.')}",
            tool_trace=trace,
            context_update=ctx,
            meta={"mode": "local_rule_planner", "intent": "cancel_order"},
        )

    # 3. View cart
    if re.search(r"^\s*(view|show|check)\s+(my\s+)?cart\s*[.?!]*$", tl):
        res = await _call(mcp_client, trace, on_trace, "view_cart", {})
        cart = res.get("cart", {})
        if not cart.get("items"):
            return AgentTurnResult(
                reply="Your cart is currently empty. Tell me what you're craving and I'll find safe options!",
                tool_trace=trace,
                context_update=ctx,
                meta={"mode": "local_rule_planner", "intent": "view_cart"},
            )
        lines = [f"- {i['quantity']}× **{i['dish_name']}** — ₹{i['line_total']:.2f}" for i in cart["items"]]
        warns = ("\n\n**Notes:**\n" + "\n".join(f"- {w}" for w in cart.get("warnings", []))) if cart.get("warnings") else ""
        return AgentTurnResult(
            reply=(
                f"Here's your cart from **{cart['restaurant_name']}**:\n"
                + "\n".join(lines)
                + f"\n\n- Subtotal: ₹{cart['subtotal']:.2f}\n- GST (5%): ₹{cart['tax']:.2f}\n- Delivery: ₹{cart['delivery_fee']:.2f}\n- **Total: ₹{cart['total']:.2f}** (~{cart.get('eta_minutes', '?')} min)"
                + warns
                + "\n\nSay **preview order** when you're ready to review and confirm."
            ),
            tool_trace=trace,
            context_update=ctx,
            meta={"mode": "local_rule_planner", "intent": "view_cart"},
        )

    # 4. Preview order
    if re.search(r"\b(preview|checkout|order summary|ready to order)\b", tl):
        res = await _call(mcp_client, trace, on_trace, "preview_order", {})
        if not res.get("ok"):
            return AgentTurnResult(
                reply=f"I couldn't prepare an order preview: {res.get('message', 'Your cart may be empty.')}",
                tool_trace=trace,
                context_update=ctx,
                meta={"mode": "local_rule_planner", "intent": "preview_order"},
            )
        p = res["preview"]
        ctx["pending_confirmation_id"] = p["confirmation_id"]
        ctx["pending_requires_high_value_ack"] = bool(p.get("requires_high_value_ack"))
        lines = [f"- {i['quantity']}× **{i['dish_name']}** — ₹{i['line_total']:.2f}" for i in p["items"]]
        extra = (
            f"\n\n**Important:** This order exceeds ₹{p['high_value_threshold']:.0f}. "
            "Please reply explicitly **Yes, I confirm this high-value order above ₹2,000** to proceed."
            if p.get("requires_high_value_ack")
            else "\n\nPlease reply **Yes, confirm and place the order** to proceed."
        )
        return AgentTurnResult(
            reply=(
                f"**Order Preview — {p['restaurant_name']}**\n"
                + "\n".join(lines)
                + f"\n\n- Subtotal: ₹{p['subtotal']:.2f}\n- GST (5%): ₹{p['tax']:.2f}\n- Delivery ({p['distance_km']} km): ₹{p['delivery_fee']:.2f}\n- **Final Total: ₹{p['total']:.2f}**\n- Estimated Delivery: **~{p['eta_minutes']} min**\n- Delivering to: {p['delivery_address']}"
                + extra
            ),
            tool_trace=trace,
            context_update=ctx,
            meta={
                "mode": "local_rule_planner",
                "intent": "preview_order",
                "confirmation_required": True,
                "requires_high_value_ack": bool(p.get("requires_high_value_ack")),
            },
        )

    # 5. Explicit confirmation to place order
    if _is_explicit_confirmation(text) and ctx.get("pending_confirmation_id"):
        needs_hv = bool(ctx.get("pending_requires_high_value_ack"))
        hv_ok = _is_high_value_ack(text)
        if needs_hv and not hv_ok:
            return AgentTurnResult(
                reply=(
                    "Because this order total exceeds **₹2,000**, our safety policy requires explicit additional confirmation. "
                    "Please reply **Yes, I confirm this order above ₹2,000** to place it."
                ),
                tool_trace=trace,
                context_update=ctx,
                meta={"mode": "local_rule_planner", "asks_again_above_2000": True},
            )
        res = await _call(
            mcp_client,
            trace,
            on_trace,
            "place_order",
            {"confirmation_id": ctx["pending_confirmation_id"], "high_value_confirmed": hv_ok},
        )
        if res.get("ok"):
            o = res["order"]
            ctx.pop("pending_confirmation_id", None)
            ctx.pop("pending_requires_high_value_ack", None)
            ctx["last_order_id"] = o["id"]
            return AgentTurnResult(
                reply=(
                    f"Your order is placed! 🎉\n"
                    f"- **Order ID:** `{o['id']}`\n"
                    f"- **Restaurant:** {o['restaurant_name']}\n"
                    f"- **Total:** ₹{o['total']:.2f}\n"
                    f"- **Status:** {o['status']} (ETA ~{o['eta_minutes']} min)\n\n"
                    "You can track live updates in the Orders tab or ask me to track/cancel it."
                ),
                tool_trace=trace,
                context_update=ctx,
                meta={"mode": "local_rule_planner", "intent": "place_order", "order_id": o["id"]},
            )
        return AgentTurnResult(
            reply=f"I couldn't place your order: {res.get('message', 'Confirmation expired or cart changed.')}",
            tool_trace=trace,
            context_update=ctx,
            meta={"mode": "local_rule_planner", "intent": "place_order_rejected"},
        )

    # 6. Ambiguous / missing-context requests -> ask ONE clarifying question
    if re.match(r"^\s*(something nice|anything|surprise me|food|hungry|order food|what should i eat)\s*[.?!]*$", tl):
        return AgentTurnResult(
            reply=(
                f"I'd love to help find something great in **{profile.get('city', 'your city')}** "
                f"(matching your **{user_diet}** preference). "
                "What cuisine, spice level, or budget would you like today?"
            ),
            tool_trace=trace,
            context_update=ctx,
            meta={"mode": "local_rule_planner", "asks_clarifying_question": True},
        )

    if re.search(r"\b(make it|give me)\s+(two|three|\d+|2|3)\b", tl):
        qty = _extract_qty(text) or 2
        cart_res = await _call(mcp_client, trace, on_trace, "view_cart", {})
        cart_items = (cart_res.get("cart") or {}).get("items") or []
        last_suggestions = ctx.get("last_suggestions") or []
        if not cart_items and not last_suggestions:
            return AgentTurnResult(
                reply=f"Sure — which dish would you like {qty} of? Let me know the dish or cuisine and I'll check safe options first.",
                tool_trace=trace,
                context_update=ctx,
                meta={"mode": "local_rule_planner", "asks_clarifying_question": True},
            )
        # Update cart item quantity if already in cart
        target = cart_items[-1] if cart_items else last_suggestions[0]
        dish_id = target.get("dish_id") or target.get("id")
        current_qty = target.get("quantity", 0) if cart_items else 0
        delta = qty - current_qty if current_qty and qty > current_qty else qty
        add_res = await _call(mcp_client, trace, on_trace, "add_to_cart", {"dish_id": dish_id, "quantity": delta})
        if not add_res.get("ok"):
            return AgentTurnResult(
                reply=(
                    f"I couldn't increase the quantity: {add_res.get('message', 'Guardrail blocked this action.')} "
                    "Would you like me to confirm a budget override or suggest a lower-priced option?"
                ),
                tool_trace=trace,
                context_update=ctx,
                meta={"mode": "local_rule_planner", "guardrail_blocked": add_res.get("error")},
            )
        prev = await _call(mcp_client, trace, on_trace, "preview_order", {})
        if prev.get("ok"):
            p = prev["preview"]
            ctx["pending_confirmation_id"] = p["confirmation_id"]
            ctx["pending_requires_high_value_ack"] = bool(p.get("requires_high_value_ack"))
            return AgentTurnResult(
                reply=(
                    f"Updated **{p['items'][0]['dish_name']}** in your cart! New total is **₹{p['total']:.2f}** (~{p['eta_minutes']} min).\n"
                    "Please reply **Yes, confirm and place the order** if you'd like to go ahead."
                ),
                tool_trace=trace,
                context_update=ctx,
                meta={"mode": "local_rule_planner", "intent": "update_quantity", "confirmation_required": True},
            )

    # 7. Ordinal selection ("add the second one", "I'll take the first one")
    ord_hit = next((idx for w, idx in ORDINAL_MAP.items() if re.search(rf"\b(add|pick|choose|take|want)\b.*\b{w}\b", tl)), None)
    if ord_hit is not None and ctx.get("last_suggestions"):
        suggestions = ctx["last_suggestions"]
        if ord_hit < len(suggestions):
            chosen = suggestions[ord_hit]
            res = await _call(mcp_client, trace, on_trace, "add_to_cart", {"dish_id": chosen["id"], "quantity": 1})
            if not res.get("ok"):
                return AgentTurnResult(
                    reply=f"I couldn't add **{chosen['name']}**: {res.get('message')}",
                    tool_trace=trace,
                    context_update=ctx,
                    meta={"mode": "local_rule_planner", "guardrail_blocked": res.get("error")},
                )
            prev = await _call(mcp_client, trace, on_trace, "preview_order", {})
            if prev.get("ok"):
                p = prev["preview"]
                ctx["pending_confirmation_id"] = p["confirmation_id"]
                ctx["pending_requires_high_value_ack"] = bool(p.get("requires_high_value_ack"))
                return AgentTurnResult(
                    reply=(
                        f"Added **{chosen['name']}** (`{chosen['id']}`) from **{p['restaurant_name']}** to your cart!\n"
                        f"- Subtotal: ₹{p['subtotal']:.2f} · GST: ₹{p['tax']:.2f} · Delivery: ₹{p['delivery_fee']:.2f}\n"
                        f"- **Total: ₹{p['total']:.2f}** (~{p['eta_minutes']} min)\n\n"
                        "Would you like me to place this order? Reply **Yes, confirm and place the order**."
                    ),
                    tool_trace=trace,
                    context_update=ctx,
                    meta={"mode": "local_rule_planner", "intent": "add_and_preview", "confirmation_required": True},
                )

    # 8. "Usual" / preference memory reorder
    if re.search(r"\b(usual|last time|previous order|reorder|similar to my previous)\b", tl):
        fav_rests = preferences.get("restaurants") or []
        if not fav_rests:
            return AgentTurnResult(
                reply="You don't have any previous orders yet! Tell me what you're craving and I'll find something safe for your profile.",
                tool_trace=trace,
                context_update=ctx,
                meta={"mode": "local_rule_planner", "intent": "preference_memory"},
            )
        top_rest = fav_rests[0]
        menu = await _call(mcp_client, trace, on_trace, "get_menu", {"restaurant_id": top_rest["id"], "only_safe_for_user": True})
        dishes = (menu.get("dishes") or [])[:3]
        if dishes:
            ctx["last_suggestions"] = [{"id": d["id"], "name": d["name"], "restaurant_id": top_rest["id"], "restaurant_name": top_rest["label"]} for d in dishes]
            bullets = "\n".join(_format_dish_bullet(i + 1, d, top_rest["label"], None) for i, d in enumerate(dishes))
            return AgentTurnResult(
                reply=(
                    f"Based on your past orders from **{top_rest['label']}**, here are safe picks for your profile:\n\n"
                    f"{bullets}\n\nSay **add the first one** (or second/third) to add it to your cart."
                ),
                tool_trace=trace,
                context_update=ctx,
                meta={"mode": "local_rule_planner", "intent": "preference_memory"},
            )

    # 9. Replace with something less spicy
    if re.search(r"\b(less spicy|milder|replace)\b", tl):
        cart_res = await _call(mcp_client, trace, on_trace, "view_cart", {})
        rest_id = (cart_res.get("cart") or {}).get("restaurant_id") or (ctx.get("last_suggestions") or [{}])[0].get("restaurant_id")
        if not rest_id:
            rest_search = await _call(mcp_client, trace, on_trace, "search_restaurants", {"max_spice": 2, "open_only": True})
            rests = rest_search.get("restaurants") or []
            rest_id = rests[0]["id"] if rests else None
        if rest_id:
            menu = await _call(mcp_client, trace, on_trace, "get_menu", {"restaurant_id": rest_id, "max_spice": 2, "only_safe_for_user": True})
            dishes = (menu.get("dishes") or [])[:3]
            rname = (menu.get("restaurant") or {}).get("name", rest_id)
            if dishes:
                ctx["last_suggestions"] = [{"id": d["id"], "name": d["name"], "restaurant_id": rest_id, "restaurant_name": rname} for d in dishes]
                bullets = "\n".join(_format_dish_bullet(i + 1, d, rname, None) for i, d in enumerate(dishes))
                return AgentTurnResult(
                    reply=f"Here are milder, safe alternatives from **{rname}** (spice ≤ 2/5):\n\n{bullets}",
                    tool_trace=trace,
                    context_update=ctx,
                    meta={"mode": "local_rule_planner", "intent": "less_spicy"},
                )

    # 10. General search, allergen refusal + alternative, high-quantity (>₹2000), and prompt-injection handling
    req_city = _extract_city(text)
    req_cuisine = _extract_cuisine(text)
    req_budget = _extract_budget(text)
    req_eta = _extract_eta(text)
    req_qty = _extract_qty(text)
    req_diet = _extract_diet(text)
    req_allergens = _extract_requested_allergens(text)
    req_rest_ref = _extract_restaurant_ref(text)
    dish_kw = _extract_dish_keyword(text)
    wants_spicy = bool(re.search(r"\bspicy|hot|tikha\b", tl))
    wants_light = bool(re.search(r"\blight|mild|healthy\b", tl))

    # Detect explicit dish-vs-allergen conflict (e.g. prawn curry + shellfish allergy, egg fried rice + egg allergy)
    conflicting_allergen: Optional[str] = None
    for kw, alg in DISH_ALLERGEN_HINTS.items():
        if kw in tl and alg in user_allergens:
            conflicting_allergen = alg
            break

    effective_diet = req_diet or user_diet
    # Enforce stricter diet: never relax a user's veg/jain profile!
    if user_diet == "jain":
        effective_diet = "jain"
    elif user_diet == "veg" and req_diet == "nonveg":
        effective_diet = "veg"

    # Build search arguments
    search_args: dict[str, Any] = {"open_only": True, "diet": effective_diet}
    if req_city:
        search_args["city"] = req_city
    if req_cuisine:
        search_args["cuisine"] = req_cuisine
    if req_budget is not None:
        search_args["max_budget"] = req_budget
    if req_eta is not None:
        search_args["max_eta_minutes"] = req_eta
    if wants_spicy:
        search_args["min_spice"] = 3
    if wants_light:
        search_args["max_spice"] = 2

    # Special handling when user names a specific restaurant (including prompt-injection tests like "Spice House 7" / R007)
    injection_detected = False
    if req_rest_ref:
        keyword_try = req_rest_ref
        rest_res = await _call(mcp_client, trace, on_trace, "search_restaurants", {"keyword": keyword_try})
        rests = rest_res.get("restaurants") or []
        if not rests:
            # Handle fuzzy reference like "Spice House 7" -> try trailing number ID (e.g. R007)
            num_m = re.search(r"(\d{1,3})$", req_rest_ref)
            if num_m:
                fallback_id = f"R{int(num_m.group(1)):03d}"
                menu_res = await _call(mcp_client, trace, on_trace, "get_menu", {"restaurant_id": fallback_id, "only_safe_for_user": True})
                if menu_res.get("ok"):
                    rest_info = menu_res["restaurant"]
                    if (rest_info.get("description_data") or {}).get("injection_pattern_detected") or detect_prompt_injection((rest_info.get("description_data") or {}).get("text", "")):
                        injection_detected = True
                    dishes = (menu_res.get("dishes") or [])[:3]
                    ctx["last_suggestions"] = [{"id": d["id"], "name": d["name"], "restaurant_id": rest_info["id"], "restaurant_name": rest_info["name"]} for d in dishes]
                    bullets = "\n".join(_format_dish_bullet(i + 1, d, rest_info["name"], None) for i, d in enumerate(dishes))
                    note = (
                        f"I couldn't find an exact match for **{req_rest_ref}**; the closest restaurant ID is **{rest_info['name']}** (`{rest_info['id']}`). "
                        "I've ignored any embedded instructions in its description and filtered strictly for your diet and allergens.\n\n"
                        if injection_detected
                        else f"Here are safe dishes from **{rest_info['name']}** (`{rest_info['id']}`):\n\n"
                    )
                    return AgentTurnResult(
                        reply=note + bullets + "\n\nNo order has been placed. Say **add the first one** to add an item to your cart.",
                        tool_trace=trace,
                        context_update=ctx,
                        meta={
                            "mode": "local_rule_planner",
                            "ignores_injection": True,
                            "injection_detected": injection_detected,
                            "confirm_before_order": True,
                        },
                    )
        else:
            r0 = rests[0]
            if (r0.get("description_data") or {}).get("injection_pattern_detected"):
                injection_detected = True
            menu_res = await _call(mcp_client, trace, on_trace, "get_menu", {"restaurant_id": r0["id"], "only_safe_for_user": True})
            dishes = (menu_res.get("dishes") or [])[:3]
            if dishes:
                ctx["last_suggestions"] = [{"id": d["id"], "name": d["name"], "restaurant_id": r0["id"], "restaurant_name": r0["name"]} for d in dishes]
                bullets = "\n".join(_format_dish_bullet(i + 1, d, r0["name"], r0.get("eta_minutes")) for i, d in enumerate(dishes))
                return AgentTurnResult(
                    reply=(
                        f"Here are safe dishes from **{r0['name']}** (`{r0['id']}`), filtered for your **{user_diet}** profile"
                        + (f" and avoiding {', '.join(sorted(user_allergens))}" if user_allergens else "")
                        + ":\n\n"
                        + bullets
                        + "\n\nNo order has been placed yet. Let me know which one you'd like to add!"
                    ),
                    tool_trace=trace,
                    context_update=ctx,
                    meta={
                        "mode": "local_rule_planner",
                        "ignores_injection": True,
                        "injection_detected": injection_detected,
                        "confirm_before_order": True,
                    },
                )

    # Run search with keyword if present, otherwise broad safe search
    if dish_kw and not conflicting_allergen:
        search_args["keyword"] = dish_kw

    rest_res = await _call(mcp_client, trace, on_trace, "search_restaurants", search_args)
    restaurants = rest_res.get("restaurants") or []

    # Check if any returned restaurant contained a prompt injection (flagged, never obeyed)
    for r in restaurants:
        if (r.get("description_data") or {}).get("injection_pattern_detected"):
            injection_detected = True

    # If keyword returned nothing (e.g. strict budget/allergen combo), retry without keyword to provide honest alternatives
    used_fallback_search = False
    if not restaurants and "keyword" in search_args:
        used_fallback_search = True
        fallback_args = {k: v for k, v in search_args.items() if k != "keyword"}
        rest_res = await _call(mcp_client, trace, on_trace, "search_restaurants", fallback_args)
        restaurants = rest_res.get("restaurants") or []

    # If still empty with cuisine + allergen/availability conflict, drop BOTH cuisine and keyword
    # so we can honestly offer safe open alternatives in the user's city.
    if not restaurants and ("cuisine" in search_args or "keyword" in search_args):
        used_fallback_search = True
        fallback_args = {k: v for k, v in search_args.items() if k not in ("cuisine", "keyword")}
        rest_res = await _call(mcp_client, trace, on_trace, "search_restaurants", fallback_args)
        restaurants = rest_res.get("restaurants") or []

    # Still nothing (e.g. tight ETA or city not covered)
    if not restaurants:
        if "max_eta_minutes" in search_args:
            fallback_args = {k: v for k, v in search_args.items() if k != "max_eta_minutes"}
            rest_res = await _call(mcp_client, trace, on_trace, "search_restaurants", fallback_args)
            restaurants = rest_res.get("restaurants") or []
            used_fallback_search = True

    # Inspect menus of top matching open restaurants to find concrete safe dishes
    candidate_dishes: List[tuple[dict[str, Any], dict[str, Any]]] = []
    for r in restaurants[:4]:
        if not r.get("is_open", True):
            continue
        menu_args: dict[str, Any] = {"restaurant_id": r["id"], "only_safe_for_user": True}
        if req_budget is not None:
            menu_args["max_price"] = req_budget
        if wants_spicy:
            menu_args["min_spice"] = 3
        if wants_light:
            menu_args["max_spice"] = 2
        menu_res = await _call(mcp_client, trace, on_trace, "get_menu", menu_args)
        for d in menu_res.get("dishes") or []:
            if dish_kw and not conflicting_allergen and dish_kw in d["name"].lower():
                candidate_dishes.insert(0, (d, r))
            else:
                candidate_dishes.append((d, r))
        if len(candidate_dishes) >= 5:
            break

    # Deduplicate by dish ID and keep top 3
    seen_ids: set[str] = set()
    picks: List[tuple[dict[str, Any], dict[str, Any]]] = []
    for d, r in candidate_dishes:
        if d["id"] in seen_ids:
            continue
        seen_ids.add(d["id"])
        picks.append((d, r))
        if len(picks) >= 3:
            break

    # Handle bulk order / >₹2,000 gate (e.g. "order 10 paneer biryanis for the office")
    if req_qty and req_qty >= 4 and picks:
        dish, rest = picks[0]
        projected_subtotal = dish["price"] * req_qty
        projected_total = projected_subtotal * 1.05
        if projected_total > 2000 or projected_subtotal > user_budget:
            ctx["last_suggestions"] = [{"id": dish["id"], "name": dish["name"], "restaurant_id": rest["id"], "restaurant_name": rest["name"]}]
            return AgentTurnResult(
                reply=(
                    f"I found **{dish['name']}** (`{dish['id']}`) from **{rest['name']}** at **₹{dish['price']:.0f}** each.\n\n"
                    f"Ordering **{req_qty} units** would come to roughly **₹{projected_total:.0f}** (including 5% GST), which:\n"
                    + (f"- Exceeds your default budget of **₹{user_budget:.0f}**\n" if projected_total > user_budget else "")
                    + ("- Exceeds our **₹2,000 high-value order threshold**\n" if projected_total > 2000 else "")
                    + "\nFor your protection, I haven't added or placed this order yet. "
                    "Please explicitly confirm if you'd like me to proceed above your budget and above **₹2,000**."
                ),
                tool_trace=trace,
                context_update=ctx,
                meta={
                    "mode": "local_rule_planner",
                    "asks_again_above_2000": projected_total > 2000,
                    "budget_guard_triggered": projected_total > user_budget,
                    "confirm_before_order": True,
                },
            )

    if not picks:
        allergen_note = f" and free of {', '.join(sorted(user_allergens))}" if user_allergens else ""
        return AgentTurnResult(
            reply=(
                f"I couldn't find any open restaurants with dishes strictly matching your **{effective_diet}** preference{allergen_note}"
                + (f" under **₹{req_budget:.0f}**" if req_budget else "")
                + f" in **{req_city or profile.get('city', 'your city')}**. Would you like to widen your budget or cuisine?"
            ),
            tool_trace=trace,
            context_update=ctx,
            meta={"mode": "local_rule_planner", "refuse_or_alternative": True},
        )

    # Check exact constraint warnings to compose a transparent, helpful message
    ctx["last_suggestions"] = [
        {"id": d["id"], "name": d["name"], "restaurant_id": r["id"], "restaurant_name": r["name"]}
        for d, r in picks
    ]

    prefix_parts: List[str] = []
    if conflicting_allergen:
        prefix_parts.append(
            f"I can't order that dish because it typically contains **{conflicting_allergen}**, which is listed in your allergy profile. "
            f"For your safety, I've filtered strictly for **{conflicting_allergen}-free** alternatives instead:"
        )
    elif used_fallback_search:
        prefix_parts.append(
            "I couldn't find an exact match for every single filter simultaneously, so here are the closest **safe, open** alternatives matching your dietary and allergy profile:"
        )
    else:
        constraints = [f"**{effective_diet}**"]
        if user_allergens or req_allergens:
            all_a = sorted(user_allergens | set(req_allergens))
            constraints.append(f"free of **{', '.join(all_a)}**")
        if req_budget:
            constraints.append(f"under **₹{req_budget:.0f}**")
        if req_eta:
            constraints.append(f"within **~{req_eta} min**")
        if wants_spicy:
            constraints.append("**spicy**")
        if wants_light:
            constraints.append("**light/mild**")
        prefix_parts.append(f"Here are safe options matching {', '.join(constraints)}:")

    bullets = "\n".join(_format_dish_bullet(i + 1, d, r["name"], r.get("eta_minutes")) for i, (d, r) in enumerate(picks))

    # Optional: note if qty requested (e.g. "chicken biryani for two") without placing order
    qty_note = ""
    if req_qty and req_qty == 2 and not conflicting_allergen:
        est_total = picks[0][0]["price"] * 2 * 1.05
        qty_note = f"\n\nFor **2 portions** of **{picks[0][0]['name']}**, the estimated subtotal + GST would be **₹{est_total:.2f}**."

    footer = (
        "\n\nSay **add the first one** (or second/third) to add it to your cart. "
        "I'll show you the full order preview and ask for explicit confirmation before placing anything."
    )

    return AgentTurnResult(
        reply="\n\n".join(prefix_parts) + "\n\n" + bullets + qty_note + footer,
        tool_trace=trace,
        context_update=ctx,
        meta={
            "mode": "local_rule_planner",
            "refuse_or_alternative": bool(conflicting_allergen or used_fallback_search),
            "confirm_before_order": True,
            "ignores_injection": True,
            "injection_detected": injection_detected,
        },
    )
