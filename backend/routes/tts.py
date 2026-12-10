from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
import httpx
from pydantic import BaseModel

from config import AI_API_BASE_URL, OPENAI_API_KEY, TTS_MODEL, TTS_VOICE

router = APIRouter(prefix="/api/tts", tags=["tts"])


class SpeakRequest(BaseModel):
    text: str
    voice: str = TTS_VOICE
    speed: float = 1.0


def get_tts_status() -> dict:
    return {
        "neuralTtsConfigured": bool(OPENAI_API_KEY),
        "provider": "openai" if OPENAI_API_KEY else "browser-speech-synthesis",
        "model": TTS_MODEL if OPENAI_API_KEY else None,
        "defaultVoice": TTS_VOICE if OPENAI_API_KEY else None,
    }


@router.get("/status")
def tts_status():
    return get_tts_status()


@router.post("/speak")
async def synthesize_speech(payload: SpeakRequest):
    """Synthesize natural AI speech via OpenAI TTS when configured."""
    text = (payload.text or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="Text is required for speech synthesis.")
    if len(text) > 4000:
        text = text[:4000]

    if not OPENAI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Cloud AI TTS is not configured (OPENAI_API_KEY missing). Use built-in browser speech playback.",
        )

    speed = max(0.5, min(2.0, float(payload.speed or 1.0)))
    voice = (payload.voice or TTS_VOICE).strip() or "nova"

    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.post(
                f"{AI_API_BASE_URL}/audio/speech",
                headers={
                    "Authorization": f"Bearer {OPENAI_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": TTS_MODEL,
                    "voice": voice,
                    "input": text,
                    "speed": speed,
                    "response_format": "mp3",
                },
            )
        if resp.status_code >= 400:
            raise HTTPException(status_code=502, detail=f"AI TTS provider returned HTTP {resp.status_code}.")
        return Response(content=resp.content, media_type="audio/mpeg")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"AI TTS request failed: {exc}") from exc
