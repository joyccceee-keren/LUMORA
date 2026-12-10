import json
from pathlib import Path
import uuid

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool

from config import ALLOWED_PDF_EXTENSIONS, DOCUMENTS_UPLOAD_DIR, MAX_PDF_BYTES
from database.db import get_connection, utc_now_iso
from services.pdf_service import extract_pdf_content
from utils.security import (
    build_stored_filename,
    derive_title_from_filename,
    resolve_safe_path,
    sanitize_filename,
    validate_pdf_magic_bytes,
)

router = APIRouter(prefix="/api/documents", tags=["documents"])


def _row_to_summary(row) -> dict:
    return {
        "id": row["id"],
        "title": row["title"],
        "originalFilename": row["original_filename"],
        "fileSize": row["file_size"],
        "mimeType": row["mime_type"],
        "status": row["status"],
        "statusMessage": row["status_message"],
        "pageCount": row["page_count"],
        "wordCount": row["word_count"],
        "charCount": row["char_count"],
        "lastAccessedAt": row["last_accessed_at"],
        "createdAt": row["created_at"],
    }


def _row_to_detail(row) -> dict:
    summary = _row_to_summary(row)
    summary["extractedText"] = row["extracted_text"]
    try:
        summary["pages"] = json.loads(row["pages_json"] or "[]")
    except json.JSONDecodeError:
        summary["pages"] = []
    return summary


@router.get("")
def list_documents():
    """List all uploaded PDF documents ordered by most recent."""
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM documents ORDER BY created_at DESC"
        ).fetchall()
    return {"items": [_row_to_summary(r) for r in rows]}


@router.get("/{doc_id}")
def get_document(doc_id: str):
    """Fetch full extracted content and metadata for a single document."""
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    return _row_to_detail(row)


@router.post("/upload", status_code=201)
async def upload_document(
    file: UploadFile = File(...),
    title: str = Form(default=""),
):
    """Validate, securely store, and extract structured text from an uploaded PDF."""
    original_name = sanitize_filename(file.filename or "document.pdf")
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_PDF_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Only .pdf files are supported for document upload.")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if len(content) > MAX_PDF_BYTES:
        max_mb = MAX_PDF_BYTES // (1024 * 1024)
        raise HTTPException(status_code=413, detail=f"PDF exceeds the {max_mb} MB size limit.")
    if not validate_pdf_magic_bytes(content[:32]):
        raise HTTPException(status_code=400, detail="Invalid PDF file signature. Please upload a valid PDF document.")

    doc_id = uuid.uuid4().hex
    stored_filename = build_stored_filename(ext)
    target_path = resolve_safe_path(DOCUMENTS_UPLOAD_DIR, stored_filename)
    target_path.write_bytes(content)

    fallback_title = title.strip() or derive_title_from_filename(original_name)
    extraction = await run_in_threadpool(extract_pdf_content, target_path, fallback_title)
    final_title = title.strip() if title.strip() else extraction.title
    now = utc_now_iso()

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO documents (
                id, title, original_filename, stored_filename, file_size, mime_type,
                status, status_message, page_count, word_count, char_count,
                extracted_text, pages_json, last_accessed_at, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                doc_id,
                final_title,
                original_name,
                stored_filename,
                len(content),
                file.content_type or "application/pdf",
                extraction.status,
                extraction.status_message,
                extraction.page_count,
                extraction.word_count,
                extraction.char_count,
                extraction.extracted_text,
                json.dumps(extraction.pages),
                now,
                now,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()

    return _row_to_detail(row)


@router.post("/{doc_id}/access")
def record_document_access(doc_id: str):
    """Update last_accessed_at timestamp when a student opens a document in a studio."""
    now = utc_now_iso()
    with get_connection() as conn:
        cur = conn.execute("UPDATE documents SET last_accessed_at = ? WHERE id = ?", (now, doc_id))
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Document not found.")
    return {"id": doc_id, "lastAccessedAt": now}


@router.delete("/{doc_id}")
def delete_document(doc_id: str):
    """Delete a document record and remove its protected file from disk."""
    with get_connection() as conn:
        row = conn.execute("SELECT stored_filename FROM documents WHERE id = ?", (doc_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Document not found.")
        stored_filename = row["stored_filename"]
        conn.execute("DELETE FROM documents WHERE id = ?", (doc_id,))
        conn.commit()

    try:
        file_path = resolve_safe_path(DOCUMENTS_UPLOAD_DIR, stored_filename)
        if file_path.exists():
            file_path.unlink()
    except ValueError:
        pass

    return {"deleted": True, "id": doc_id}
