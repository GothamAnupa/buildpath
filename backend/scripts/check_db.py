"""Verify backend/.env database settings. Prints no secrets.

Run from backend/:  python scripts/check_db.py
"""

import asyncio
import sys
from urllib.parse import urlparse

from sqlalchemy import text

sys.path.insert(0, ".")
from app.core.config import get_settings  # noqa: E402
from app.db.session import get_engine  # noqa: E402

PLACEHOLDERS = ("YOUR-", "your-")


async def main() -> int:
    s = get_settings()
    url = s.database_url
    if not url or any(p in url for p in PLACEHOLDERS):
        print("FAIL: DATABASE_URL is empty or still a placeholder in backend/.env")
        return 1
    if not url.startswith("postgresql+asyncpg://"):
        print("FAIL: DATABASE_URL must start with postgresql+asyncpg://")
        return 1
    u = urlparse(url)
    print(f"Target: host={u.hostname} port={u.port} db={u.path.lstrip('/')} user={u.username}")
    try:
        async with get_engine().connect() as conn:
            version = (await conn.execute(text("select version()"))).scalar_one()
            now = (await conn.execute(text("select now()"))).scalar_one()
            print("OK: connected")
            print("  server:", version.split(",")[0])
            print("  now():", now)
    except Exception as exc:  # report type + message only
        print(f"FAIL: {type(exc).__name__}: {exc}")
        return 1
    finally:
        await get_engine().dispose()
    if not s.supabase_url or "YOUR-" in s.supabase_url:
        print("NOTE: SUPABASE_URL not set yet")
    return 0


sys.exit(asyncio.run(main()))
