from pathlib import Path
import os
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

UPLOAD_DIR = BASE_DIR / "uploads"
DOCUMENTS_UPLOAD_DIR = UPLOAD_DIR / "documents"
MEDIA_UPLOAD_DIR = UPLOAD_DIR / "media"
DATABASE_DIR = BASE_DIR / "database"
DB_PATH = DATABASE_DIR / "lumora.db"

for _dir in (UPLOAD_DIR, DOCUMENTS_UPLOAD_DIR, MEDIA_UPLOAD_DIR, DATABASE_DIR):
    _dir.mkdir(parents=True, exist_ok=True)

ALLOWED_PDF_EXTENSIONS = {".pdf"}
ALLOWED_MEDIA_EXTENSIONS = {".mp3", ".wav", ".m4a", ".ogg", ".webm", ".mp4", ".mov"}

MAX_PDF_BYTES = int(os.getenv("LUMORA_MAX_PDF_MB", "25")) * 1024 * 1024
MAX_MEDIA_BYTES = int(os.getenv("LUMORA_MAX_MEDIA_MB", "100")) * 1024 * 1024
MAX_OCR_PAGES = int(os.getenv("LUMORA_MAX_OCR_PAGES", "25"))

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "").strip()
STT_API_BASE_URL = os.getenv("STT_API_BASE_URL", "https://api.openai.com/v1").strip().rstrip("/")
STT_MODEL = os.getenv("STT_MODEL", "whisper-1").strip()
STT_PROVIDER = os.getenv("STT_PROVIDER", "auto").strip().lower()
WHISPER_LOCAL_MODEL = os.getenv("WHISPER_LOCAL_MODEL", "base").strip()

AI_API_BASE_URL = os.getenv("AI_API_BASE_URL", STT_API_BASE_URL).strip().rstrip("/")
AI_MODEL = os.getenv("AI_MODEL", "gpt-4o-mini").strip()
TTS_MODEL = os.getenv("TTS_MODEL", "tts-1").strip()
TTS_VOICE = os.getenv("TTS_VOICE", "nova").strip()

CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "LUMORA_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
    ).split(",")
    if origin.strip()
]
