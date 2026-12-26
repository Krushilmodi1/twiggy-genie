from __future__ import annotations

import asyncio
import json
from typing import List, Tuple

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.agent.genie_service import LLMConfigurationError, handle_genie_turn
from app.database import SessionLocal, get_db
from app.models import Conversation, Message, User, UserProfile
from app.routers.deps import get_current_user_and_profile, get_raw_bearer_token
from app.schemas import ChatRequest, ChatResponse, ConversationOut, MessageOut, ToolTraceEntry

router = APIRouter(tags=["genie"])


@router.get("/api/conversations", response_model=List[ConversationOut])
def list_conversations(
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    db: Session = Depends(get_db),
) -> List[ConversationOut]:
    user, _ = auth
    convs = (
        db.query(Conversation)
        .filter(Conversation.user_id == user.id)
        .order_by(desc(Conversation.updated_at))
        .limit(50)
        .all()
    )
    result: List[ConversationOut] = []
    for c in convs:
        cnt = db.query(Message).filter(Message.conversation_id == c.id).count()
        result.append(
            ConversationOut(
                id=c.id,
                title=c.title,
                created_at=c.created_at,
                updated_at=c.updated_at,
                message_count=cnt,
            )
        )
    return result


@router.get("/api/conversations/{conversation_id}/messages", response_model=List[MessageOut])
def get_conversation_messages(
    conversation_id: str,
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    db: Session = Depends(get_db),
) -> List[MessageOut]:
    user, _ = auth
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.user_id == user.id)
        .first()
    )
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "CONVERSATION_NOT_FOUND", "message": "Conversation not found."},
        )
    msgs = (
        db.query(Message)
        .filter(Message.conversation_id == conv.id)
        .order_by(Message.created_at.asc())
        .all()
    )
    return [
        MessageOut(
            id=m.id,
            role=m.role,
            content=m.content,
            tool_calls=m.tool_calls,
            meta=m.meta,
            created_at=m.created_at,
        )
        for m in msgs
    ]


@router.delete("/api/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: str,
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    db: Session = Depends(get_db),
) -> dict:
    user, _ = auth
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.user_id == user.id)
        .first()
    )
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "CONVERSATION_NOT_FOUND", "message": "Conversation not found."},
        )
    db.delete(conv)
    db.commit()
    return {"message": "Conversation deleted."}


@router.post("/api/genie/chat", response_model=ChatResponse)
async def genie_chat(
    payload: ChatRequest,
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    raw_token: str = Depends(get_raw_bearer_token),
    db: Session = Depends(get_db),
) -> ChatResponse:
    user, profile = auth
    try:
        conv, msg, result = await handle_genie_turn(
            db,
            user=user,
            profile=profile,
            bearer_token=raw_token,
            user_message=payload.message,
            conversation_id=payload.conversation_id,
        )
    except LLMConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"error": "LLM_NOT_CONFIGURED", "message": str(exc)},
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "error": "UPSTREAM_LLM_UNAVAILABLE",
                "message": f"Genie AI provider is temporarily unavailable. Please retry in a moment. ({type(exc).__name__})",
            },
        )
    return ChatResponse(
        conversation_id=conv.id,
        message_id=msg.id,
        reply=result.reply,
        tool_trace=[ToolTraceEntry(**t) for t in result.tool_trace],
        meta=msg.meta or {},
    )


@router.post("/api/genie/chat/stream")
async def genie_chat_stream(
    payload: ChatRequest,
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    raw_token: str = Depends(get_raw_bearer_token),
):
    """
    SSE streaming endpoint for Genie chat.
    Emits: status, tool_call, token, done, error.
    All commerce operations run through the real /mcp Streamable HTTP server.
    """
    user, profile = auth
    user_id = user.id
    event_queue: asyncio.Queue[tuple[str, dict]] = asyncio.Queue()

    async def on_trace(trace: dict) -> None:
        await event_queue.put(("tool_call", trace))

    async def run_turn():
        with SessionLocal() as db:
            u = db.query(User).filter(User.id == user_id).first()
            p = db.query(UserProfile).filter(UserProfile.user_id == user_id).first()
            if not u or not p:
                await event_queue.put(("error", {"message": "User profile not found."}))
                return
            await event_queue.put(("status", {"message": "Understanding your request..."}))
            try:
                conv, msg, result = await handle_genie_turn(
                    db,
                    user=u,
                    profile=p,
                    bearer_token=raw_token,
                    user_message=payload.message,
                    conversation_id=payload.conversation_id,
                    on_trace=on_trace,
                )
            except LLMConfigurationError as exc:
                await event_queue.put(("error", {"code": "LLM_NOT_CONFIGURED", "message": str(exc)}))
                return
            except Exception as exc:
                await event_queue.put(
                    (
                        "error",
                        {
                            "code": "UPSTREAM_LLM_UNAVAILABLE",
                            "message": f"Genie AI provider is temporarily unavailable. Please retry in a moment. ({type(exc).__name__})",
                        },
                    )
                )
                return
            await event_queue.put(("conversation", {"conversation_id": conv.id}))
            # Stream reply progressively in readable word chunks
            words = result.reply.split(" ")
            chunk_size = 4
            for i in range(0, len(words), chunk_size):
                piece = " ".join(words[i : i + chunk_size])
                if i + chunk_size < len(words):
                    piece += " "
                await event_queue.put(("token", {"text": piece}))
                await asyncio.sleep(0.015)

            await event_queue.put(
                (
                    "done",
                    {
                        "conversation_id": conv.id,
                        "message_id": msg.id,
                        "reply": result.reply,
                        "tool_trace": result.tool_trace,
                        "meta": msg.meta or {},
                    },
                )
            )

    async def event_generator():
        task = asyncio.create_task(run_turn())
        try:
            while not task.done() or not event_queue.empty():
                try:
                    ev_type, ev_data = await asyncio.wait_for(event_queue.get(), timeout=0.2)
                    yield f"event: {ev_type}\ndata: {json.dumps(ev_data, ensure_ascii=False)}\n\n"
                except asyncio.TimeoutError:
                    continue
            if task.exception():
                yield f"event: error\ndata: {json.dumps({'message': str(task.exception())})}\n\n"
        except asyncio.CancelledError:
            task.cancel()
            raise

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
