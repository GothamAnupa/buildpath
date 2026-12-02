from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.main import create_app

ALLOWED = "http://localhost:5173"


def _client(origins: str | None = None) -> AsyncClient:
    kwargs = {"_env_file": None}
    if origins is not None:
        kwargs["cors_origins"] = origins
    app = create_app(Settings(**kwargs))
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://test")


def _preflight(origin: str, method: str = "PATCH", headers: str = "authorization,content-type"):
    return {
        "Origin": origin,
        "Access-Control-Request-Method": method,
        "Access-Control-Request-Headers": headers,
    }


async def test_preflight_allowed_for_web_dev_origin():
    async with _client() as c:
        r = await c.options("/api/v1/me", headers=_preflight(ALLOWED))
    assert r.status_code == 200
    assert r.headers["access-control-allow-origin"] == ALLOWED
    assert "PATCH" in r.headers["access-control-allow-methods"]
    assert "authorization" in r.headers["access-control-allow-headers"].lower()


async def test_preflight_rejected_for_unknown_origin():
    async with _client() as c:
        r = await c.options("/api/v1/me", headers=_preflight("https://evil.example"))
    assert r.status_code == 400
    assert "access-control-allow-origin" not in r.headers


async def test_actual_response_carries_cors_header_for_allowed_origin():
    async with _client() as c:
        r = await c.get("/api/v1/health", headers={"Origin": ALLOWED})
    assert r.status_code == 200
    assert r.headers["access-control-allow-origin"] == ALLOWED


async def test_no_cors_header_for_unknown_origin():
    async with _client() as c:
        r = await c.get("/api/v1/health", headers={"Origin": "https://evil.example"})
    assert r.status_code == 200
    assert "access-control-allow-origin" not in r.headers


async def test_credentials_are_never_allowed():
    async with _client() as c:
        r = await c.options("/api/v1/me", headers=_preflight(ALLOWED))
    assert "access-control-allow-credentials" not in r.headers


async def test_custom_origin_list_from_settings():
    async with _client("https://app.example.com/, http://localhost:5173") as c:
        ok = await c.options("/api/v1/me", headers=_preflight("https://app.example.com"))
        other = await c.options("/api/v1/me", headers=_preflight("https://other.example.com"))
    assert ok.headers["access-control-allow-origin"] == "https://app.example.com"
    assert other.status_code == 400
