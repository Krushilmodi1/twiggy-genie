from __future__ import annotations

import asyncio
from collections import defaultdict
from typing import Dict, Set


class OrderEventBus:
    """Lightweight in-process pub/sub keyed by user_id for SSE live order tracking."""

    def __init__(self) -> None:
        self._subscribers: Dict[str, Set[asyncio.Queue]] = defaultdict(set)

    def subscribe(self, user_id: str) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=50)
        self._subscribers[user_id].add(q)
        return q

    def unsubscribe(self, user_id: str, queue: asyncio.Queue) -> None:
        subs = self._subscribers.get(user_id)
        if subs:
            subs.discard(queue)
            if not subs:
                del self._subscribers[user_id]

    def publish_sync(self, user_id: str, event: dict) -> None:
        subs = self._subscribers.get(user_id)
        if not subs:
            return
        for q in list(subs):
            try:
                q.put_nowait(event)
            except asyncio.QueueFull:
                pass


order_event_bus = OrderEventBus()
