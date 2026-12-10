import json
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel

from database.db import DEFAULT_PREFERENCES, get_connection, utc_now_iso

router = APIRouter(prefix="/api/preferences", tags=["preferences"])


class PreferencesPayload(BaseModel):
    theme: str = "light"
    highContrast: bool = False
    fontSize: int = 18
    lineHeight: float = 1.7
    letterSpacing: float = 0.0
    fontFamily: str = "sans"
    contentWidth: str = "comfortable"
    reducedMotion: bool = False
    enhancedFocus: bool = True
    keyboardHints: bool = True
    screenReaderVerbosity: str = "balanced"
    speechRate: float = 1.0
    speechVolume: float = 1.0
    preferredVoice: str = ""


@router.get("")
def get_preferences() -> dict[str, Any]:
    """Return persisted accessibility preferences."""
    with get_connection() as conn:
        row = conn.execute("SELECT settings_json, updated_at FROM preferences WHERE id = 'default'").fetchone()
    if row is None:
        return {"settings": DEFAULT_PREFERENCES, "updatedAt": utc_now_iso()}
    stored = json.loads(row["settings_json"])
    merged = {**DEFAULT_PREFERENCES, **stored}
    return {"settings": merged, "updatedAt": row["updated_at"]}


@router.put("")
def update_preferences(payload: PreferencesPayload) -> dict[str, Any]:
    """Persist accessibility preferences to SQLite."""
    settings = payload.model_dump()
    now = utc_now_iso()
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO preferences (id, settings_json, updated_at)
            VALUES ('default', ?, ?)
            ON CONFLICT(id) DO UPDATE SET settings_json = excluded.settings_json, updated_at = excluded.updated_at
            """,
            (json.dumps(settings), now),
        )
        conn.commit()
    return {"settings": settings, "updatedAt": now}
