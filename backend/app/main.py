from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import SessionLocal, init_db
from app.mcp_server.server import build_mcp_asgi_app
from app.models import Dish, Restaurant
from app.routers import auth, cart, genie, orders, profile, restaurants
from app.services.order_simulator import run_order_simulator

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger(__name__)

settings = get_settings()
mcp_asgi_app, mcp_server = build_mcp_asgi_app()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()

    stop_event = asyncio.Event()
    sim_task = None
    if settings.enable_order_simulator:
        sim_task = asyncio.create_task(run_order_simulator(stop_event))

    # Enter the official MCP Server's StreamableHTTPSessionManager lifespan
    async with mcp_server.session_manager.run():
        logger.info("Twiggy Genie API + Remote MCP Server ready (MCP path=%s)", settings.mcp_endpoint_path)
        try:
            yield
        finally:
            stop_event.set()
            if sim_task:
                try:
                    await asyncio.wait_for(sim_task, timeout=5.0)
                except asyncio.TimeoutError:
                    sim_task.cancel()


app = FastAPI(
    title="Twiggy Genie API",
    description=(
        "AI-powered food ordering platform backend with Commerce REST API, "
        "strict dietary/allergen/budget guardrails, cryptographic order confirmations, "
        "and an authenticated Remote MCP Server at /mcp."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# REST routers
app.include_router(auth.router)
app.include_router(profile.router)
app.include_router(restaurants.router)
app.include_router(cart.router)
app.include_router(orders.router)
app.include_router(genie.router)


@app.get("/health", tags=["system"])
def health() -> dict:
    current = get_settings()
    with SessionLocal() as db:
        rest_count = db.query(Restaurant).count()
        dish_count = db.query(Dish).count()
    llm = current.resolve_llm_status()
    return {
        "status": "ok",
        "service": current.app_name,
        "mcp_endpoint": current.mcp_endpoint_path,
        "dataset": {"restaurants": rest_count, "dishes": dish_count},
        "genie_provider": llm["active_provider"],
        "requested_provider": llm["requested_provider"],
        "active_model": llm["active_model"],
        "live_llm_active": llm["live_llm_active"],
        "llm_error": llm["error"],
        "order_simulator": current.enable_order_simulator,
    }


# Mount authenticated Remote Streamable HTTP MCP Server at /mcp
# Handle both /mcp and /mcp/ without a 307 redirect so strict MCP clients connect cleanly.
app.mount(settings.mcp_endpoint_path, mcp_asgi_app)


@app.middleware("http")
async def _normalize_mcp_path(request, call_next):
    if request.scope.get("path") == settings.mcp_endpoint_path:
        request.scope["path"] = f"{settings.mcp_endpoint_path}/"
    return await call_next(request)
