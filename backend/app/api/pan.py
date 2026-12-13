"""Loopback-only service assistant. Each socket owns a short-lived browser."""
import asyncio
import json
import threading
from concurrent.futures import ThreadPoolExecutor

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.agent.service_browser import ServiceBrowser
from app.agent.portals import SERVICES
from app.speech.transcriber import speech_engine

router = APIRouter()
slots = threading.BoundedSemaphore(2)
LOCAL = {"127.0.0.1", "localhost", "::1"}


@router.get("/api/portals")
def portals():
    return [{"id": key, **vars(s), "host": s.host} for key, s in SERVICES.items()]


@router.websocket("/api/portal")
@router.websocket("/api/pan")
async def pan_session(socket: WebSocket):
    if (not socket.client or socket.client.host not in LOCAL
            or socket.url.hostname not in LOCAL
            or socket.headers.get("origin") not in {"http://localhost:3000", "http://127.0.0.1:3000"}
            or not slots.acquire(blocking=False)):
        await socket.close(code=1008)
        return
    # Playwright sync objects need a single owning thread, including on Windows.
    pool = ThreadPoolExecutor(max_workers=1)
    loop = asyncio.get_running_loop()
    portal = ServiceBrowser()
    try:
        await socket.accept()
        while True:
            packet = await asyncio.wait_for(socket.receive(), timeout=1800)
            if packet["type"] == "websocket.disconnect":
                break
            audio = packet.get("bytes")
            try:
                if audio is not None:
                    if not 256 <= len(audio) <= 2_000_000 or portal.manual:
                        raise ValueError
                    transcript = await loop.run_in_executor(pool, speech_engine.dictate_telugu, audio)
                    result = {"stage": "dictation", "text": transcript}
                    del transcript
                else:
                    raw = packet["text"]
                    if len(raw) > 512:
                        raise ValueError
                    command = json.loads(raw)
                    if not isinstance(command, dict):
                        raise ValueError
                    if command.get("action") == "close":
                        break
                    if socket.url.path == "/api/pan" and command.get("action") == "open" and command.get("kind") not in {"new","reprint"}:
                        raise ValueError
                    result = await loop.run_in_executor(pool, portal.handle, command)
            except Exception:
                # Never log or echo form data, browser errors, or audio contents.
                result = {"stage": "speechError" if audio is not None else "unavailable"}
            await socket.send_json(result)
            result = packet = audio = raw = command = None
    except (asyncio.TimeoutError, WebSocketDisconnect):
        pass
    finally:
        try:
            await loop.run_in_executor(pool, portal.close)
        finally:
            pool.shutdown(wait=False)
            slots.release()
