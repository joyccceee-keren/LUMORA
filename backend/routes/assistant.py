from typing import Optional

from fastapi import APIRouter, HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel

from database.db import get_connection
from services.ai_service import answer_document_question

router = APIRouter(prefix="/api/assistant", tags=["assistant"])


class AskRequest(BaseModel):
    documentId: str
    question: str
    pageNumber: Optional[int] = None
    paragraphText: Optional[str] = None


@router.post("/ask")
async def ask_lumora(payload: AskRequest):
    """Answer a question strictly grounded in the student's uploaded PDF."""
    if not payload.question.strip():
        raise HTTPException(status_code=400, detail="Please enter a question about the document.")

    with get_connection() as conn:
        row = conn.execute("SELECT * FROM documents WHERE id = ?", (payload.documentId,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Document not found.")

    return await run_in_threadpool(
        answer_document_question,
        row,
        payload.question,
        payload.pageNumber,
        payload.paragraphText,
    )
