from fastapi import APIRouter

from config import MAX_MEDIA_BYTES, MAX_PDF_BYTES
from routes.tts import get_tts_status
from services.ai_service import get_ai_status
from services.ocr_service import get_ocr_status
from services.stt_service import get_stt_status

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health_check():
    """Return service readiness, upload limits, and OCR/TTS/STT/AI configuration status."""
    return {
        "status": "ok",
        "service": "lumora-backend",
        "limits": {
            "maxPdfBytes": MAX_PDF_BYTES,
            "maxMediaBytes": MAX_MEDIA_BYTES,
        },
        "ocr": get_ocr_status(),
        "tts": get_tts_status(),
        "ai": get_ai_status(),
        "stt": get_stt_status(),
    }
