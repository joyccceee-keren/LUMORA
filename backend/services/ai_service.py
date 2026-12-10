import json
import re
from typing import Any

import httpx

from config import AI_API_BASE_URL, AI_MODEL, OPENAI_API_KEY

STOP_WORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does", "explain",
    "for", "from", "give", "how", "i", "in", "is", "it", "me", "of", "on", "or",
    "page", "paragraph", "please", "read", "revision", "short", "simple", "summarize",
    "summary", "that", "the", "this", "to", "topic", "what", "when", "where", "which",
    "who", "why", "with", "words", "you", "your", "again", "important", "points",
}

WORD_RE = re.compile(r"[A-Za-z0-9]{2,}")
SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+")


def get_ai_status() -> dict[str, Any]:
    """Report Ask LUMORA AI provider configuration transparently."""
    return {
        "llmConfigured": bool(OPENAI_API_KEY),
        "provider": "openai" if OPENAI_API_KEY else "extractive",
        "model": AI_MODEL if OPENAI_API_KEY else "document-extractive-fallback",
    }


def _tokenize(text: str) -> set[str]:
    return {w.lower() for w in WORD_RE.findall(text or "") if w.lower() not in STOP_WORDS}


def _collect_excerpts(
    pages: list[dict[str, Any]],
    question: str,
    page_number: int | None,
    paragraph_text: str | None,
    limit: int = 8,
) -> tuple[list[dict[str, Any]], bool]:
    """Select the most relevant document excerpts and indicate whether query keywords matched."""
    query_tokens = _tokenize(question)
    scored: list[tuple[float, int, str]] = []

    if paragraph_text and paragraph_text.strip():
        p_num = page_number or 1
        scored.append((1000.0, p_num, paragraph_text.strip()))

    for page in pages:
        p_num = int(page.get("page", 1))
        for blk in page.get("blocks", []):
            text = str(blk.get("text", "")).strip()
            if not text:
                continue
            if paragraph_text and text == paragraph_text.strip():
                continue

            blk_tokens = _tokenize(text)
            overlap = len(query_tokens & blk_tokens)
            score = float(overlap)
            if page_number and p_num == page_number:
                score += 2.5
            if blk.get("type") == "heading":
                score += 0.3
            scored.append((score, p_num, text))

    # Sort descending by relevance score, keeping document order on ties
    scored.sort(key=lambda item: -item[0])

    has_keyword_match = any(
        len(query_tokens & _tokenize(item[2])) > 0 for item in scored
    )

    selected: list[dict[str, Any]] = []
    seen_texts: set[str] = set()
    for score, p_num, text in scored:
        if text in seen_texts:
            continue
        seen_texts.add(text)
        selected.append({"page": p_num, "text": text, "score": score})
        if len(selected) >= limit:
            break

    return selected, has_keyword_match


def _extractive_answer(
    doc_title: str,
    pages: list[dict[str, Any]],
    question: str,
    page_number: int | None,
    paragraph_text: str | None,
    fallback_note: str = "",
) -> dict[str, Any]:
    q_lower = question.lower().strip()
    is_summary_intent = any(
        kw in q_lower
        for kw in (
            "summarize", "summary", "important", "key point", "overview",
            "revision", "explain", "simple", "main idea",
        )
    )

    # Focused paragraph explanation
    if paragraph_text and paragraph_text.strip():
        sentences = [s.strip() for s in SENTENCE_SPLIT_RE.split(paragraph_text.strip()) if s.strip()]
        p_label = f"Page {page_number}" if page_number else "selected passage"
        bullets = "\n".join(f"• {s}" for s in sentences[:4])
        answer = (
            f"Based on the {p_label} of \"{doc_title}\", here are the core ideas from that passage:\n\n"
            f"{bullets}"
        )
        if fallback_note:
            answer += f"\n\nNote: {fallback_note}"
        return {
            "answer": answer,
            "citations": [{"page": page_number or 1, "excerpt": paragraph_text.strip()[:220]}],
            "grounded": True,
            "provider": "extractive",
        }

    # Page-specific revision or summary
    if page_number and is_summary_intent:
        target_page = next((p for p in pages if int(p.get("page", 0)) == page_number), None)
        if target_page:
            blocks = target_page.get("blocks", [])
            headings = [b["text"] for b in blocks if b.get("type") == "heading"]
            sentences = []
            for b in blocks:
                if b.get("type") != "heading":
                    for s in SENTENCE_SPLIT_RE.split(b.get("text", "")):
                        if s.strip():
                            sentences.append(s.strip())
            lines = [f"Revision of Page {page_number} from \"{doc_title}\":", ""]
            if headings:
                lines.append("Topics covered: " + "; ".join(headings[:5]))
                lines.append("")
            for s in sentences[:5]:
                lines.append(f"• {s}")
            if not sentences and not headings:
                lines.append("This page has no extracted paragraphs to summarize.")
            if fallback_note:
                lines.extend(["", f"Note: {fallback_note}"])
            return {
                "answer": "\n".join(lines),
                "citations": [{"page": page_number, "excerpt": (target_page.get("text") or "")[:220]}],
                "grounded": True,
                "provider": "extractive",
            }

    excerpts, has_keyword_match = _collect_excerpts(
        pages=pages,
        question=question,
        page_number=page_number,
        paragraph_text=paragraph_text,
        limit=6,
    )

    query_tokens = _tokenize(question)

    # Full-document summary / important points intent
    if is_summary_intent:
        headings = []
        highlights = []
        for page in pages[:12]:
            p_num = int(page.get("page", 1))
            for blk in page.get("blocks", []):
                txt = blk.get("text", "").strip()
                if not txt:
                    continue
                if blk.get("type") == "heading":
                    headings.append(f"{txt} (Page {p_num})")
                elif len(highlights) < 5:
                    first_sentence = SENTENCE_SPLIT_RE.split(txt)[0].strip()
                    if first_sentence:
                        highlights.append((p_num, first_sentence))

        lines = [f"Key points from \"{doc_title}\":", ""]
        if headings:
            lines.append("Main sections: " + ", ".join(headings[:6]))
            lines.append("")
        for p_num, sent in highlights:
            lines.append(f"• {sent} (Page {p_num})")
        if fallback_note:
            lines.extend(["", f"Note: {fallback_note}"])
        return {
            "answer": "\n".join(lines),
            "citations": [{"page": p, "excerpt": s[:200]} for p, s in highlights[:4]],
            "grounded": True,
            "provider": "extractive",
        }

    # Specific question without keyword overlap -> honest refusal
    if query_tokens and not has_keyword_match:
        return {
            "answer": (
                f"I could not find information answering that question in \"{doc_title}\". "
                "Please ask about a topic or page present in the uploaded PDF."
            ),
            "citations": [],
            "grounded": False,
            "provider": "extractive",
        }

    # Return grounded sentences matching the question
    matched_lines = []
    citations = []
    for item in excerpts[:4]:
        if item["score"] <= 0:
            continue
        p_num = item["page"]
        sentences = [s.strip() for s in SENTENCE_SPLIT_RE.split(item["text"]) if s.strip()]
        best_sent = max(
            sentences or [item["text"]],
            key=lambda s: len(query_tokens & _tokenize(s)),
        )
        matched_lines.append(f"• {best_sent} (Page {p_num})")
        citations.append({"page": p_num, "excerpt": best_sent[:220]})

    if not matched_lines:
        return {
            "answer": f"I could not find information answering that question in \"{doc_title}\".",
            "citations": [],
            "grounded": False,
            "provider": "extractive",
        }

    answer = f"From \"{doc_title}\":\n\n" + "\n".join(matched_lines)
    if fallback_note:
        answer += f"\n\nNote: {fallback_note}"
    return {
        "answer": answer,
        "citations": citations,
        "grounded": True,
        "provider": "extractive",
    }


def answer_document_question(
    doc_row: Any,
    question: str,
    page_number: int | None = None,
    paragraph_text: str | None = None,
) -> dict[str, Any]:
    """Answer a student's question strictly grounded in the uploaded PDF content."""
    clean_question = (question or "").strip()
    if not clean_question:
        raise ValueError("Please enter or speak a question about the document.")

    if doc_row["status"] != "ready":
        return {
            "answer": (
                f"This document is not ready for questions yet (status: {doc_row['status']}). "
                f"{doc_row['status_message']}"
            ),
            "citations": [],
            "grounded": False,
            "provider": "none",
        }

    try:
        pages = json.loads(doc_row["pages_json"] or "[]")
    except json.JSONDecodeError:
        pages = []

    if not pages and doc_row["extracted_text"]:
        pages = [{"page": 1, "blocks": [{"type": "paragraph", "text": doc_row["extracted_text"]}]}]

    excerpts, has_keyword_match = _collect_excerpts(
        pages=pages,
        question=clean_question,
        page_number=page_number,
        paragraph_text=paragraph_text,
        limit=8,
    )

    if not OPENAI_API_KEY:
        return _extractive_answer(
            doc_title=doc_row["title"],
            pages=pages,
            question=clean_question,
            page_number=page_number,
            paragraph_text=paragraph_text,
            fallback_note=(
                "Using offline document-extractive mode. Set OPENAI_API_KEY in backend/.env "
                "for generative explanations in simpler words."
            ),
        )

    # Generative LLM mode strictly grounded in excerpts
    context_text = "\n\n".join(
        f"[Page {item['page']}]\n{item['text']}" for item in excerpts
    )
    system_prompt = (
        "You are LUMORA, an accessible educational learning assistant for students with visual impairments. "
        "Answer ONLY using the provided excerpts from the student's uploaded PDF. "
        "Cite page numbers in parentheses like (Page 2). "
        "Use clear, simple, concise language suitable for listening aloud. "
        "Do NOT invent or assume facts not present in the excerpts. "
        "If the answer cannot be found in the excerpts, reply clearly: "
        "'I could not find this information in the uploaded document.'"
    )
    user_prompt = (
        f"Document Title: {doc_row['title']}\n"
        f"Student Question: {clean_question}\n\n"
        f"Document Excerpts:\n{context_text}"
    )

    try:
        with httpx.Client(timeout=45.0) as client:
            response = client.post(
                f"{AI_API_BASE_URL}/chat/completions",
                headers={
                    "Authorization": f"Bearer {OPENAI_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": AI_MODEL,
                    "temperature": 0.2,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                },
            )
        if response.status_code >= 400:
            return _extractive_answer(
                doc_title=doc_row["title"],
                pages=pages,
                question=clean_question,
                page_number=page_number,
                paragraph_text=paragraph_text,
                fallback_note=f"AI service returned HTTP {response.status_code}; showing direct excerpts instead.",
            )

        data = response.json()
        content = data["choices"][0]["message"]["content"].strip()
        return {
            "answer": content,
            "citations": [{"page": item["page"], "excerpt": item["text"][:200]} for item in excerpts[:3]],
            "grounded": has_keyword_match or bool(paragraph_text) or bool(page_number),
            "provider": "openai",
            "model": AI_MODEL,
        }
    except Exception:
        return _extractive_answer(
            doc_title=doc_row["title"],
            pages=pages,
            question=clean_question,
            page_number=page_number,
            paragraph_text=paragraph_text,
            fallback_note="External AI service was unreachable; showing direct excerpts from your PDF.",
        )
