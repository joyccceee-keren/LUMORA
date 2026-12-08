from fastapi import APIRouter

from config import MAX_MEDIA_BYTES, MAX_PDF_BYTES
from services.stt_service import get_stt_status

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health_check():
    """Return service readiness, upload limits, and Speech-to-Text configuration status."""
    return {
        "status": "ok",
        "service": "lumora-backend",
        "limits": {
            "maxPdfBytes": MAX_PDF_BYTES,
            "maxMediaBytes": MAX_MEDIA_BYTES,
        },
        "stt": get_stt_status(),
    }
