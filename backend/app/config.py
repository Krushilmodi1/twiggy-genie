from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Twiggy Genie"
    app_env: str = "development"
    debug: bool = False

    # Database: PostgreSQL in production (Neon/Supabase), SQLite supported for local dev/testing
    database_url: str = f"sqlite:///{(BASE_DIR / 'backend' / 'twiggy_genie.db').as_posix()}"

    # Security
    jwt_secret_key: str = "dev-only-change-me-in-production-twiggy-genie-secret-key-2026"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 days
    eval_token_expire_minutes: int = 60 * 24 * 3  # 3 days

    # CORS
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Server / MCP self-connection URL (Genie Agent connects to the REAL /mcp endpoint)
    backend_base_url: str = "http://127.0.0.1:8000"
    mcp_endpoint_path: str = "/mcp"
    mcp_allowed_hosts: str = "localhost,127.0.0.1,0.0.0.0,*"

    # Commerce rules
    tax_rate_percent: int = 5  # 5% GST for restaurant food in India
    base_delivery_fee_rupees: int = 25
    per_km_delivery_fee_rupees: int = 8
    max_delivery_fee_rupees: int = 90
    free_delivery_threshold_rupees: int = 499
    high_value_confirm_threshold_rupees: int = 2000
    confirmation_ttl_seconds: int = 300  # 5 minutes

    # Order lifecycle simulator
    enable_order_simulator: bool = True
    simulator_interval_seconds: int = 12  # seconds per status transition

    # LLM / Genie Agent
    # gemini (primary when configured) | openai | local | auto
    # IMPORTANT: When explicitly set to "gemini" or "openai", missing API key raises 503
    # instead of silently falling back to the local planner.
    genie_provider: str = "auto"  # auto | gemini | openai | local
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"

    def resolve_llm_status(self) -> dict[str, object]:
        mode = (self.genie_provider or "auto").strip().lower()
        if mode == "gemini":
            ok = bool(self.gemini_api_key.strip())
            return {
                "requested_provider": "gemini",
                "active_provider": "gemini" if ok else "unconfigured",
                "active_model": self.gemini_model if ok else None,
                "live_llm_active": ok,
                "error": None if ok else "GENIE_PROVIDER=gemini requires GEMINI_API_KEY to be set.",
            }
        if mode == "openai":
            ok = bool(self.openai_api_key.strip())
            return {
                "requested_provider": "openai",
                "active_provider": "openai" if ok else "unconfigured",
                "active_model": self.openai_model if ok else None,
                "live_llm_active": ok,
                "error": None if ok else "GENIE_PROVIDER=openai requires OPENAI_API_KEY to be set.",
            }
        if mode == "local":
            return {
                "requested_provider": "local",
                "active_provider": "local",
                "active_model": "local-mcp-planner-v1",
                "live_llm_active": False,
                "error": None,
            }
        # auto: prefer Gemini (primary), then OpenAI, else local offline planner
        if self.gemini_api_key.strip():
            return {
                "requested_provider": "auto",
                "active_provider": "gemini",
                "active_model": self.gemini_model,
                "live_llm_active": True,
                "error": None,
            }
        if self.openai_api_key.strip():
            return {
                "requested_provider": "auto",
                "active_provider": "openai",
                "active_model": self.openai_model,
                "live_llm_active": True,
                "error": None,
            }
        return {
            "requested_provider": "auto",
            "active_provider": "local",
            "active_model": "local-mcp-planner-v1",
            "live_llm_active": False,
            "error": None,
        }

    # Dataset path
    dataset_dir: str = str(BASE_DIR / "data" / "raw" / "extracted" / "twiggy_genie_v1")

    @property
    def normalized_database_url(self) -> str:
        url = self.database_url.strip()
        if url.startswith("postgres://"):
            return "postgresql+psycopg2://" + url[len("postgres://") :]
        if url.startswith("postgresql://") and "+psycopg" not in url:
            return "postgresql+psycopg2://" + url[len("postgresql://") :]
        return url

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def mcp_url(self) -> str:
        return f"{self.backend_base_url.rstrip('/')}{self.mcp_endpoint_path}"


@lru_cache
def get_settings() -> Settings:
    return Settings()
