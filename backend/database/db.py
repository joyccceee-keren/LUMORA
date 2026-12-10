import json
import sqlite3
from contextlib import closing, contextmanager
from datetime import datetime, timezone
from typing import Iterator

from config import DB_PATH

DEFAULT_PREFERENCES = {
    "theme": "light",
    "highContrast": False,
    "fontSize": 18,
    "lineHeight": 1.7,
    "letterSpacing": 0.0,
    "fontFamily": "sans",
    "contentWidth": "comfortable",
    "reducedMotion": False,
    "enhancedFocus": True,
    "keyboardHints": True,
    "screenReaderVerbosity": "balanced",
    "speechRate": 1.0,
    "speechVolume": 1.0,
    "preferredVoice": "",
}


def utc_now_iso() -> str:
    """Return an ISO-8601 UTC timestamp string."""
    return datetime.now(timezone.utc).isoformat()


def init_db() -> None:
    """Create SQLite tables if they do not exist."""
    with closing(sqlite3.connect(DB_PATH)) as conn:
        with conn:
            conn.execute("PRAGMA journal_mode=WAL;")
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS documents (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    original_filename TEXT NOT NULL,
                    stored_filename TEXT NOT NULL,
                    file_size INTEGER NOT NULL,
                    mime_type TEXT NOT NULL,
                    status TEXT NOT NULL,
                    status_message TEXT NOT NULL,
                    page_count INTEGER NOT NULL DEFAULT 0,
                    word_count INTEGER NOT NULL DEFAULT 0,
                    char_count INTEGER NOT NULL DEFAULT 0,
                    extracted_text TEXT NOT NULL DEFAULT '',
                    pages_json TEXT NOT NULL DEFAULT '[]',
                    last_accessed_at TEXT,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS media_items (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    original_filename TEXT NOT NULL,
                    stored_filename TEXT NOT NULL,
                    file_size INTEGER NOT NULL,
                    mime_type TEXT NOT NULL,
                    media_kind TEXT NOT NULL,
                    status TEXT NOT NULL,
                    status_message TEXT NOT NULL,
                    language TEXT DEFAULT '',
                    duration_seconds REAL DEFAULT 0,
                    transcript_text TEXT NOT NULL DEFAULT '',
                    segments_json TEXT NOT NULL DEFAULT '[]',
                    last_accessed_at TEXT,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS preferences (
                    id TEXT PRIMARY KEY,
                    settings_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            existing = conn.execute("SELECT id FROM preferences WHERE id = 'default'").fetchone()
            if existing is None:
                conn.execute(
                    "INSERT INTO preferences (id, settings_json, updated_at) VALUES (?, ?, ?)",
                    ("default", json.dumps(DEFAULT_PREFERENCES), utc_now_iso()),
                )


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    """Provide a SQLite connection with row factory enabled."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()
