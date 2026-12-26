from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Awaitable, Callable, List, Optional

from sqlalchemy.orm import Session

from app.agent.llm_agent import AgentTurnResult, run_gemini_agent, run_openai_agent
from app.agent.local_planner import run_local_mcp_planner
from app.agent.mcp_client import TwiggyMCPClient
from app.config import get_settings
from app.constants import paise_to_rupees
from app.models import Conversation, Message, User, UserProfile
from app.services.preference_service import get_user_preference_summary

TraceCallback = Callable[[dict[str, Any]], Awaitable[None]]


class LLMConfigurationError(RuntimeError):
    """Raised when an explicit live LLM provider is requested but not properly configured."""


def _select_provider() -> str:
    """
    Resolve active agent provider.
    NEVER silently falls back to the local planner when GENIE_PROVIDER is explicitly
    set to 'gemini' or 'openai'.
    """
    settings = get_settings()
    status = settings.resolve_llm_status()
    if status["error"]:
        raise LLMConfigurationError(str(status["error"]))
    return str(status["active_provider"])


def get_or_create_conversation(
    db: Session,
    user_id: str,
    conversation_id: Optional[str] = None,
    first_message: str = "New order chat",
) -> Conversation:
    if conversation_id:
        conv = (
            db.query(Conversation)
            .filter(Conversation.id == conversation_id, Conversation.user_id == user_id)
            .first()
        )
        if conv:
            return conv

    title = first_message.strip()[:60] + ("..." if len(first_message.strip()) > 60 else "")
    conv = Conversation(
        id=f"cnv_{uuid.uuid4().hex[:16]}",
        user_id=user_id,
        title=title or "New order chat",
        context_state={},
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return conv


async def handle_genie_turn(
    db: Session,
    *,
    user: User,
    profile: UserProfile,
    bearer_token: str,
    user_message: str,
    conversation_id: Optional[str] = None,
    on_trace: Optional[TraceCallback] = None,
    mcp_url_override: Optional[str] = None,
) -> tuple[Conversation, Message, AgentTurnResult]:
    conv = get_or_create_conversation(db, user.id, conversation_id=conversation_id, first_message=user_message)

    # Fetch recent conversation history for multi-turn memory
    prev_msgs = (
        db.query(Message)
        .filter(Message.conversation_id == conv.id)
        .order_by(Message.created_at.asc())
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in prev_msgs]

    # Persist user message immediately
    user_msg_rec = Message(
        id=f"msg_{uuid.uuid4().hex[:16]}",
        conversation_id=conv.id,
        role="user",
        content=user_message.strip(),
        created_at=datetime.now(timezone.utc),
    )
    db.add(user_msg_rec)
    db.commit()

    profile_dict = {
        "user_id": user.id,
        "name": user.name,
        "city": profile.city,
        "address": profile.address,
        "diet": profile.diet,
        "allergens": profile.allergens or [],
        "default_budget": paise_to_rupees(profile.default_budget_paise),
    }
    preferences = get_user_preference_summary(db, user.id)
    mcp_client = TwiggyMCPClient(bearer_token=bearer_token, mcp_url=mcp_url_override)

    provider = _select_provider()
    if provider == "gemini":
        result = await run_gemini_agent(
            mcp_client=mcp_client,
            profile=profile_dict,
            preferences=preferences,
            history=history,
            user_message=user_message,
            on_trace=on_trace,
        )
    elif provider == "openai":
        result = await run_openai_agent(
            mcp_client=mcp_client,
            profile=profile_dict,
            preferences=preferences,
            history=history,
            user_message=user_message,
            on_trace=on_trace,
        )
    else:
        result = await run_local_mcp_planner(
            mcp_client=mcp_client,
            profile=profile_dict,
            preferences=preferences,
            history=history,
            context_state=conv.context_state or {},
            user_message=user_message,
            on_trace=on_trace,
        )

    # Save updated context state & assistant reply
    if result.context_update:
        conv.context_state = result.context_update
    conv.updated_at = datetime.now(timezone.utc)

    meta = {
        **result.meta,
        "provider": result.provider,
        "model": result.model,
        "live_llm_active": bool(result.live_llm_active),
        "input_tokens": result.input_tokens,
        "output_tokens": result.output_tokens,
        "estimated_cost_usd": result.estimated_cost_usd,
    }
    assistant_msg = Message(
        id=f"msg_{uuid.uuid4().hex[:16]}",
        conversation_id=conv.id,
        role="assistant",
        content=result.reply,
        tool_calls=result.tool_trace,
        meta=meta,
        created_at=datetime.now(timezone.utc),
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    return conv, assistant_msg, result
