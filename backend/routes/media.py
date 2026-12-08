import json
import mimetypes
from pathlib import Path
import re
import uuid

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, Response

from config import ALLOWED_MEDIA_EXTENSIONS, MAX_MEDIA_BYTES, MEDIA_UPLOAD_DIR
from database.db import get_connection, utc_now_iso
from services.stt_service import format_transcript_export, get_stt_status, transcribe_media_file
from utils.security import (
    build_stored_filename,
    derive_title_from_filename,
    resolve_safe_path,
    sanitize_filename,
    validate_media_magic_bytes,
)

router = APIRouter(prefix="/api/media", tags=["media"])

VIDEO_EXTENSIONS = {".mp4", ".mov", ".webm"}
TIME_RANGE_RE = re.compile(
    r"(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})\s*-->\s*(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})"
)


def _row_to_summary(row) -> dict:
    return {
        "id": row["id"],
        "title": row["title"],
        "originalFilename": row["original_filename"],
        "fileSize": row["file_size"],
        "mimeType": row["mime_type"],
        "mediaKind": row["media_kind"],
        "status": row["status"],
        "statusMessage": row["status_message"],
        "language": row["language"],
        "durationSeconds": row["duration_seconds"],
        "lastAccessedAt": row["last_accessed_at"],
        "createdAt": row["created_at"],
    }


def _row_to_detail(row) -> dict:
    summary = _row_to_summary(row)
    summary["transcriptText"] = row["transcript_text"]
    try:
        summary["segments"] = json.loads(row["segments_json"] or "[]")
    except json.JSONDecodeError:
        summary["segments"] = []
    summary["streamUrl"] = f"/api/media/{row['id']}/file"
    summary["stt"] = get_stt_status()
    return summary


def _parse_timestamp_parts(h: str | None, m: str, s: str, ms: str) -> float:
    return int(h or 0) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000.0


def _parse_caption_file(raw_text: str) -> list[dict]:
    """Parse real user-supplied WebVTT or SRT subtitle files into timed caption segments."""
    blocks = re.split(r"\r?\n\r?\n+", raw_text.strip())
    segments: list[dict] = []
    idx = 0
    for block in blocks:
        lines = [line.strip() for line in block.splitlines() if line.strip()]
        if not lines or lines[0].upper().startswith("WEBVTT"):
            continue
        match = None
        text_start = 0
        for line_i, line in enumerate(lines):
            m = TIME_RANGE_RE.search(line)
            if m:
                match = m
                text_start = line_i + 1
                break
        if not match:
            continue
        start = _parse_timestamp_parts(match.group(1), match.group(2), match.group(3), match.group(4))
        end = _parse_timestamp_parts(match.group(5), match.group(6), match.group(7), match.group(8))
        cue_text = " ".join(lines[text_start:]).strip()
        if not cue_text:
            continue
        idx += 1
        segments.append({"id": idx, "start": round(start, 2), "end": round(end, 2), "text": cue_text})
    return segments


@router.get("")
def list_media():
    """List all uploaded audio/video learning materials."""
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM media_items ORDER BY created_at DESC").fetchall()
    return {"items": [_row_to_summary(r) for r in rows]}


@router.get("/{media_id}")
def get_media(media_id: str):
    """Fetch details, timed captions, and transcript for a media item."""
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM media_items WHERE id = ?", (media_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Media item not found.")
    return _row_to_detail(row)


@router.post("/upload", status_code=201)
async def upload_media(
    file: UploadFile = File(...),
    title: str = Form(default=""),
):
    """Validate, store, and attempt Speech-to-Text transcription for an audio or video file."""
    original_name = sanitize_filename(file.filename or "recording.mp3")
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_MEDIA_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported media format. Supported extensions: .mp3, .wav, .m4a, .ogg, .webm, .mp4, .mov.",
        )

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded media file is empty.")
    if len(content) > MAX_MEDIA_BYTES:
        max_mb = MAX_MEDIA_BYTES // (1024 * 1024)
        raise HTTPException(status_code=413, detail=f"Media file exceeds the {max_mb} MB size limit.")
    if not validate_media_magic_bytes(content[:64], ext):
        raise HTTPException(
            status_code=400,
            detail="File content does not match the declared audio/video format.",
        )

    media_id = uuid.uuid4().hex
    stored_filename = build_stored_filename(ext)
    target_path = resolve_safe_path(MEDIA_UPLOAD_DIR, stored_filename)
    target_path.write_bytes(content)

    guessed_mime = file.content_type or mimetypes.guess_type(original_name)[0] or "application/octet-stream"
    media_kind = "video" if (guessed_mime.startswith("video/") or ext in VIDEO_EXTENSIONS) else "audio"
    final_title = title.strip() or derive_title_from_filename(original_name)

    transcription = transcribe_media_file(target_path, original_name, guessed_mime)
    now = utc_now_iso()

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO media_items (
                id, title, original_filename, stored_filename, file_size, mime_type,
                media_kind, status, status_message, language, duration_seconds,
                transcript_text, segments_json, last_accessed_at, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                media_id,
                final_title,
                original_name,
                stored_filename,
                len(content),
                guessed_mime,
                media_kind,
                transcription.status,
                transcription.status_message,
                transcription.language,
                transcription.duration_seconds,
                transcription.transcript_text,
                json.dumps(transcription.segments),
                now,
                now,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM media_items WHERE id = ?", (media_id,)).fetchone()

    return _row_to_detail(row)


@router.post("/{media_id}/transcribe")
def retry_transcription(media_id: str):
    """Run or retry Speech-to-Text transcription on an existing uploaded media file."""
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM media_items WHERE id = ?", (media_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Media item not found.")

        file_path = resolve_safe_path(MEDIA_UPLOAD_DIR, row["stored_filename"])
        if not file_path.exists():
            raise HTTPException(status_code=404, detail="Stored media file could not be located.")

        result = transcribe_media_file(file_path, row["original_filename"], row["mime_type"])
        conn.execute(
            """
            UPDATE media_items
            SET status = ?, status_message = ?, language = ?, duration_seconds = ?,
                transcript_text = ?, segments_json = ?
            WHERE id = ?
            """,
            (
                result.status,
                result.status_message,
                result.language,
                result.duration_seconds,
                result.transcript_text,
                json.dumps(result.segments),
                media_id,
            ),
        )
        conn.commit()
        updated = conn.execute("SELECT * FROM media_items WHERE id = ?", (media_id,)).fetchone()

    return _row_to_detail(updated)


@router.post("/{media_id}/captions")
async def import_caption_file(media_id: str, file: UploadFile = File(...)):
    """Attach an existing real WebVTT (.vtt) or SubRip (.srt) caption file to a media item."""
    ext = Path(file.filename or "").suffix.lower()
    if ext not in {".vtt", ".srt"}:
        raise HTTPException(status_code=400, detail="Only .vtt or .srt caption files are accepted.")

    raw_bytes = await file.read()
    try:
        decoded = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="Caption file must be UTF-8 encoded.")

    segments = _parse_caption_file(decoded)
    if not segments:
        raise HTTPException(status_code=400, detail="No valid timed caption cues were found in the uploaded file.")

    transcript_text = " ".join(seg["text"] for seg in segments)
    duration = segments[-1]["end"]

    with get_connection() as conn:
        cur = conn.execute(
            """
            UPDATE media_items
            SET status = ?, status_message = ?, duration_seconds = ?,
                transcript_text = ?, segments_json = ?
            WHERE id = ?
            """,
            (
                "ready",
                f"Imported {len(segments)} timed caption cue(s) from {sanitize_filename(file.filename or 'captions')}.",
                duration,
                transcript_text,
                json.dumps(segments),
                media_id,
            ),
        )
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Media item not found.")
        updated = conn.execute("SELECT * FROM media_items WHERE id = ?", (media_id,)).fetchone()

    return _row_to_detail(updated)


@router.get("/{media_id}/file")
def stream_media_file(media_id: str):
    """Serve the protected media file for in-studio HTML5 playback."""
    with get_connection() as conn:
        row = conn.execute("SELECT stored_filename, mime_type, original_filename FROM media_items WHERE id = ?", (media_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Media item not found.")

    file_path = resolve_safe_path(MEDIA_UPLOAD_DIR, row["stored_filename"])
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Media file missing on server.")

    return FileResponse(path=file_path, media_type=row["mime_type"], filename=row["original_filename"])


@router.get("/{media_id}/transcript")
def download_transcript(media_id: str, format: str = Query(default="txt", pattern="^(txt|vtt|srt)$")):
    """Download the verified transcript or caption track in txt, vtt, or srt format."""
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM media_items WHERE id = ?", (media_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Media item not found.")
    if row["status"] != "ready" or (not row["transcript_text"] and row["segments_json"] == "[]"):
        raise HTTPException(status_code=400, detail="No transcript is available for this media item yet.")

    segments = json.loads(row["segments_json"] or "[]")
    content, media_type = format_transcript_export(
        title=row["title"],
        transcript_text=row["transcript_text"],
        segments=segments,
        export_format=format,
    )
    safe_base = sanitize_filename(Path(row["original_filename"]).stem)
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{safe_base}.{format}"'},
    )


@router.post("/{media_id}/access")
def record_media_access(media_id: str):
    """Update last_accessed_at timestamp when a media item is opened."""
    now = utc_now_iso()
    with get_connection() as conn:
        cur = conn.execute("UPDATE media_items SET last_accessed_at = ? WHERE id = ?", (now, media_id))
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Media item not found.")
    return {"id": media_id, "lastAccessedAt": now}


@router.delete("/{media_id}")
def delete_media(media_id: str):
    """Delete a media record and its protected file from disk."""
    with get_connection() as conn:
        row = conn.execute("SELECT stored_filename FROM media_items WHERE id = ?", (media_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Media item not found.")
        stored_filename = row["stored_filename"]
        conn.execute("DELETE FROM media_items WHERE id = ?", (media_id,))
        conn.commit()

    try:
        file_path = resolve_safe_path(MEDIA_UPLOAD_DIR, stored_filename)
        if file_path.exists():
            file_path.unlink()
    except ValueError:
        pass

    return {"deleted": True, "id": media_id}
