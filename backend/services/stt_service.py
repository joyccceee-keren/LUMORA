from dataclasses import dataclass
import importlib.util
from pathlib import Path
from typing import Any

import httpx

from config import OPENAI_API_KEY, STT_API_BASE_URL, STT_MODEL, STT_PROVIDER, WHISPER_LOCAL_MODEL


@dataclass
class TranscriptionResult:
    status: str  # "ready" | "configuration_required" | "error"
    status_message: str
    language: str
    duration_seconds: float
    transcript_text: str
    segments: list[dict[str, Any]]


def _faster_whisper_installed() -> bool:
    return importlib.util.find_spec("faster_whisper") is not None


def get_stt_status() -> dict[str, Any]:
    """Report real Speech-to-Text provider availability without faking capabilities."""
    has_openai_key = bool(OPENAI_API_KEY)
    has_local_whisper = _faster_whisper_installed()

    active_provider = None
    if STT_PROVIDER == "openai" and has_openai_key:
        active_provider = "openai"
    elif STT_PROVIDER == "local" and has_local_whisper:
        active_provider = "local"
    elif STT_PROVIDER == "auto":
        if has_openai_key:
            active_provider = "openai"
        elif has_local_whisper:
            active_provider = "local"

    return {
        "configured": active_provider is not None,
        "activeProvider": active_provider,
        "openaiConfigured": has_openai_key,
        "localWhisperInstalled": has_local_whisper,
        "model": STT_MODEL if active_provider == "openai" else (WHISPER_LOCAL_MODEL if active_provider == "local" else None),
        "setupInstructions": (
            "Set OPENAI_API_KEY in backend/.env (or configure STT_API_BASE_URL for an OpenAI-compatible Whisper API), "
            "or install faster-whisper inside backend/.venv for offline transcription."
        ),
    }


def _transcribe_with_openai(file_path: Path, original_filename: str, mime_type: str) -> TranscriptionResult:
    url = f"{STT_API_BASE_URL}/audio/transcriptions"
    headers = {"Authorization": f"Bearer {OPENAI_API_KEY}"}

    try:
        with file_path.open("rb") as audio_file:
            files = {"file": (original_filename, audio_file, mime_type or "application/octet-stream")}
            data = {
                "model": STT_MODEL,
                "response_format": "verbose_json",
                "timestamp_granularities[]": "segment",
            }
            with httpx.Client(timeout=180.0) as client:
                response = client.post(url, headers=headers, files=files, data=data)

        if response.status_code >= 400:
            detail = response.text[:400]
            return TranscriptionResult(
                status="error",
                status_message=f"Speech-to-Text API returned HTTP {response.status_code}: {detail}",
                language="",
                duration_seconds=0.0,
                transcript_text="",
                segments=[],
            )

        payload = response.json()
        raw_segments = payload.get("segments") or []
        segments: list[dict[str, Any]] = []
        for idx, seg in enumerate(raw_segments, start=1):
            text = str(seg.get("text", "")).strip()
            if not text:
                continue
            segments.append(
                {
                    "id": idx,
                    "start": round(float(seg.get("start", 0.0)), 2),
                    "end": round(float(seg.get("end", 0.0)), 2),
                    "text": text,
                }
            )

        transcript_text = str(payload.get("text", "")).strip()
        if not transcript_text and segments:
            transcript_text = " ".join(seg["text"] for seg in segments)

        duration = float(payload.get("duration") or (segments[-1]["end"] if segments else 0.0))
        language = str(payload.get("language") or "")

        return TranscriptionResult(
            status="ready",
            status_message=f"Transcribed {len(segments)} timed caption segment(s).",
            language=language,
            duration_seconds=round(duration, 2),
            transcript_text=transcript_text,
            segments=segments,
        )
    except Exception as exc:
        return TranscriptionResult(
            status="error",
            status_message=f"Speech-to-Text request failed: {exc}",
            language="",
            duration_seconds=0.0,
            transcript_text="",
            segments=[],
        )


def _transcribe_with_local_whisper(file_path: Path) -> TranscriptionResult:
    try:
        from faster_whisper import WhisperModel  # type: ignore

        model = WhisperModel(WHISPER_LOCAL_MODEL, device="cpu", compute_type="int8")
        segments_iter, info = model.transcribe(str(file_path), vad_filter=True)
        segments: list[dict[str, Any]] = []
        full_parts: list[str] = []
        for idx, seg in enumerate(segments_iter, start=1):
            text = (seg.text or "").strip()
            if not text:
                continue
            segments.append(
                {
                    "id": idx,
                    "start": round(float(seg.start), 2),
                    "end": round(float(seg.end), 2),
                    "text": text,
                }
            )
            full_parts.append(text)

        return TranscriptionResult(
            status="ready",
            status_message=f"Transcribed locally with faster-whisper ({len(segments)} segment(s)).",
            language=getattr(info, "language", "") or "",
            duration_seconds=round(float(getattr(info, "duration", 0.0) or 0.0), 2),
            transcript_text=" ".join(full_parts).strip(),
            segments=segments,
        )
    except Exception as exc:
        return TranscriptionResult(
            status="error",
            status_message=f"Local faster-whisper transcription failed: {exc}",
            language="",
            duration_seconds=0.0,
            transcript_text="",
            segments=[],
        )


def transcribe_media_file(file_path: Path, original_filename: str, mime_type: str) -> TranscriptionResult:
    """Transcribe an uploaded audio/video file using a real configured STT provider."""
    stt_info = get_stt_status()
    provider = stt_info["activeProvider"]

    if not provider:
        return TranscriptionResult(
            status="configuration_required",
            status_message=(
                "Speech-to-Text credentials are not configured on this server. "
                "Your media file was saved securely and can be played below, and live browser microphone captioning "
                "is available where supported. To transcribe uploaded files automatically, set OPENAI_API_KEY in "
                "backend/.env (or install faster-whisper in backend/.venv) and retry transcription."
            ),
            language="",
            duration_seconds=0.0,
            transcript_text="",
            segments=[],
        )

    if provider == "openai":
        return _transcribe_with_openai(file_path, original_filename, mime_type)
    return _transcribe_with_local_whisper(file_path)


def _format_timestamp_vtt(seconds: float) -> str:
    ms_total = max(0, int(round(seconds * 1000)))
    hours, rem = divmod(ms_total, 3_600_000)
    minutes, rem = divmod(rem, 60_000)
    secs, ms = divmod(rem, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d}.{ms:03d}"


def _format_timestamp_srt(seconds: float) -> str:
    return _format_timestamp_vtt(seconds).replace(".", ",")


def format_transcript_export(
    title: str,
    transcript_text: str,
    segments: list[dict[str, Any]],
    export_format: str,
) -> tuple[str, str]:
    """Format real transcript data into txt, vtt, or srt content and return (content, mime_type)."""
    fmt = export_format.lower()
    if fmt == "vtt":
        lines = ["WEBVTT", ""]
        for seg in segments:
            start = _format_timestamp_vtt(float(seg.get("start", 0)))
            end = _format_timestamp_vtt(float(seg.get("end", 0)))
            lines.append(f"{start} --> {end}")
            lines.append(str(seg.get("text", "")).strip())
            lines.append("")
        return "\n".join(lines), "text/vtt; charset=utf-8"

    if fmt == "srt":
        lines = []
        for idx, seg in enumerate(segments, start=1):
            start = _format_timestamp_srt(float(seg.get("start", 0)))
            end = _format_timestamp_srt(float(seg.get("end", 0)))
            lines.append(str(idx))
            lines.append(f"{start} --> {end}")
            lines.append(str(seg.get("text", "")).strip())
            lines.append("")
        return "\n".join(lines), "application/x-subrip; charset=utf-8"

    lines = [f"{title}", "=" * len(title), ""]
    if segments:
        for seg in segments:
            ts = _format_timestamp_vtt(float(seg.get("start", 0)))
            lines.append(f"[{ts}] {str(seg.get('text', '')).strip()}")
    else:
        lines.append(transcript_text)
    return "\n".join(lines).strip() + "\n", "text/plain; charset=utf-8"
