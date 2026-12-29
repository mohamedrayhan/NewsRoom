import asyncio
import json
from typing import AsyncGenerator, Set


class SSEBroadcaster:
    def __init__(self):
        self._clients: Set[asyncio.Queue] = set()

    def subscribe(self) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=50)
        self._clients.add(q)
        return q

    def unsubscribe(self, q: asyncio.Queue) -> None:
        self._clients.discard(q)

    async def broadcast(self, event: str, payload: dict) -> None:
        message = f"event: {event}\ndata: {json.dumps(payload, default=str)}\n\n"
        dead = []
        for q in list(self._clients):
            try:
                q.put_nowait(message)
            except asyncio.QueueFull:
                dead.append(q)
        for q in dead:
            self._clients.discard(q)

    async def stream(self, q: asyncio.Queue) -> AsyncGenerator[str, None]:
        try:
            yield ": connected\n\n"
            while True:
                try:
                    msg = await asyncio.wait_for(q.get(), timeout=25.0)
                    yield msg
                except asyncio.TimeoutError:
                    yield ": heartbeat\n\n"
        finally:
            self.unsubscribe(q)


broadcaster = SSEBroadcaster()
