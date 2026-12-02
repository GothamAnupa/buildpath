from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """All secrets are server-side and come from env / .env (never committed)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "BuildPath API"
    environment: str = "development"

    # Supabase (pending configuration)
    supabase_url: str = ""
    # Legacy HS256 secret (optional). If empty, tokens are verified via the project's JWKS.
    supabase_jwt_secret: str = ""
    supabase_jwt_audience: str = "authenticated"

    # SQLAlchemy async URL, e.g. postgresql+asyncpg://user:pass@host:5432/db
    database_url: str = ""

    # AI (used from Phase 2)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-flash-latest"

    # Browser origins allowed to call the API (comma-separated). The web dev server by default.
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]

    @property
    def jwks_url(self) -> str:
        return f"{self.supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"


@lru_cache
def get_settings() -> Settings:
    return Settings()
