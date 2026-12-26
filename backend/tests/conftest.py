from __future__ import annotations

import os
import socket
import sys
import threading
import time
from pathlib import Path

import httpx
import pytest
import uvicorn

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.config import get_settings
from app.database import SessionLocal, init_db
from app.main import app
from app.models import Dish, Restaurant
from scripts.ingest_dataset import ingest


@pytest.fixture(scope="session", autouse=True)
def ensure_dataset():
    init_db()
    with SessionLocal() as db:
        if db.query(Restaurant).count() < 120 or db.query(Dish).count() < 3000:
            ingest()


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@pytest.fixture(scope="session")
def live_server_url():
    """Start a single real Uvicorn server for REST + genuine Streamable HTTP /mcp tests."""
    port = _free_port()
    url = f"http://127.0.0.1:{port}"
    os.environ["BACKEND_BASE_URL"] = url
    get_settings.cache_clear()

    config = uvicorn.Config(app, host="127.0.0.1", port=port, log_level="error")
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()

    deadline = time.time() + 15.0
    while time.time() < deadline:
        try:
            r = httpx.get(f"{url}/health", timeout=1.0)
            if r.status_code == 200:
                break
        except Exception:
            time.sleep(0.1)
    else:
        raise RuntimeError("Live test server failed to start.")

    yield url
    server.should_exit = True
    thread.join(timeout=5.0)
    get_settings.cache_clear()


@pytest.fixture()
def client(live_server_url):
    with httpx.Client(base_url=live_server_url, timeout=30.0) as c:
        yield c


@pytest.fixture()
def db():
    with SessionLocal() as session:
        yield session
