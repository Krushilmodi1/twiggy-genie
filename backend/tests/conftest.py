from __future__ import annotations

import os
import shutil
import socket
import sys
import tempfile
import threading
import time
from pathlib import Path

import httpx
import pytest
import uvicorn

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

# Use a completely isolated temporary SQLite database and deterministic local MCP planner
# for automated tests so pytest never mutates twiggy_genie.db or flakes on external API quotas.
_TEST_TMP_DIR = tempfile.mkdtemp(prefix="twiggy_genie_pytest_")
os.environ["DATABASE_URL"] = f"sqlite:///{Path(_TEST_TMP_DIR) / 'test_twiggy_genie.db'}"
os.environ["GENIE_PROVIDER"] = "local"
os.environ["ENABLE_ORDER_SIMULATOR"] = "false"

from app.config import get_settings

get_settings.cache_clear()

from app.database import SessionLocal, init_db
from app.main import app
from app.models import Dish, Restaurant
from scripts.ingest_dataset import ingest


def pytest_sessionfinish(session, exitstatus):
    shutil.rmtree(_TEST_TMP_DIR, ignore_errors=True)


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
