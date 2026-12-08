from dataclasses import dataclass
from pathlib import Path
import statistics
from typing import Any

import pymupdf


@dataclass
class PdfExtractionResult:
    title: str
    status: str  # "ready" | "ocr_required" | "error"
    status_message: str
    page_count: int
    word_count: int
    char_count: int
    extracted_text: str
    pages: list[dict[str, Any]]


def _clean_text(text: str) -> str:
    """Normalize whitespace inside extracted PDF text blocks."""
    lines = [" ".join(line.split()) for line in text.splitlines()]
    return " ".join(part for part in lines if part).strip()


def extract_pdf_content(file_path: Path, fallback_title: str) -> PdfExtractionResult:
    """Extract structured pages, headings, and paragraphs from a PDF using PyMuPDF."""
    try:
        doc = pymupdf.open(file_path)
    except Exception as exc:
        return PdfExtractionResult(
            title=fallback_title,
            status="error",
            status_message=f"Could not open PDF file: {exc}",
            page_count=0,
            word_count=0,
            char_count=0,
            extracted_text="",
            pages=[],
        )

    try:
        if doc.is_encrypted:
            return PdfExtractionResult(
                title=fallback_title,
                status="error",
                status_message="This PDF is password-protected or encrypted. Please upload an unlocked copy.",
                page_count=doc.page_count,
                word_count=0,
                char_count=0,
                extracted_text="",
                pages=[],
            )

        meta_title = (doc.metadata or {}).get("title", "") or ""
        title = meta_title.strip() if meta_title.strip() else fallback_title

        raw_pages_blocks: list[list[dict[str, Any]]] = []
        all_font_sizes: list[float] = []
        total_images = 0

        for page_index in range(doc.page_count):
            page = doc.load_page(page_index)
            total_images += len(page.get_images(full=False))
            page_dict = page.get_text("dict", sort=True)
            blocks_for_page: list[dict[str, Any]] = []

            for block in page_dict.get("blocks", []):
                if block.get("type") != 0:
                    continue
                span_texts: list[str] = []
                span_sizes: list[float] = []
                bold_chars = 0
                total_span_chars = 0

                for line in block.get("lines", []):
                    line_parts: list[str] = []
                    for span in line.get("spans", []):
                        text_piece = span.get("text", "")
                        if text_piece.strip():
                            line_parts.append(text_piece)
                            size = float(span.get("size", 12.0))
                            span_sizes.append(size)
                            all_font_sizes.append(size)
                            total_span_chars += len(text_piece.strip())
                            flags = int(span.get("flags", 0))
                            font_name = str(span.get("font", "")).lower()
                            if (flags & 16) or "bold" in font_name or "semibold" in font_name:
                                bold_chars += len(text_piece.strip())
                    if line_parts:
                        span_texts.append("".join(line_parts))

                block_text = _clean_text("\n".join(span_texts))
                if not block_text:
                    continue

                avg_size = statistics.mean(span_sizes) if span_sizes else 12.0
                is_bold = total_span_chars > 0 and (bold_chars / total_span_chars) >= 0.7
                blocks_for_page.append(
                    {
                        "text": block_text,
                        "avg_size": round(avg_size, 2),
                        "is_bold": is_bold,
                    }
                )

            raw_pages_blocks.append(blocks_for_page)

        median_size = statistics.median(all_font_sizes) if all_font_sizes else 12.0

        structured_pages: list[dict[str, Any]] = []
        full_text_chunks: list[str] = []

        for page_num, blocks in enumerate(raw_pages_blocks, start=1):
            page_items: list[dict[str, str]] = []
            page_texts: list[str] = []

            for blk in blocks:
                text = blk["text"]
                size = blk["avg_size"]
                is_short = len(text) <= 140
                is_heading = is_short and (
                    size >= median_size * 1.18 or (blk["is_bold"] and size >= median_size * 0.98 and len(text) <= 90)
                )
                item_type = "heading" if is_heading else "paragraph"
                page_items.append({"type": item_type, "text": text})
                page_texts.append(text)

            page_joined = "\n\n".join(page_texts)
            if page_joined:
                full_text_chunks.append(f"Page {page_num}\n{page_joined}")

            structured_pages.append(
                {
                    "page": page_num,
                    "blocks": page_items,
                    "text": page_joined,
                }
            )

        extracted_text = "\n\n".join(full_text_chunks).strip()
        non_ws_chars = sum(1 for ch in extracted_text if not ch.isspace())
        words = extracted_text.split()
        word_count = len(words)

        # Detect scanned / image-only PDFs rather than returning an empty result
        if doc.page_count > 0 and (non_ws_chars < 30 or word_count < 6):
            reason = (
                f"Detected {doc.page_count} page(s) and {total_images} embedded image(s), "
                "but no readable text layer was found."
                if total_images > 0
                else f"Detected {doc.page_count} page(s), but almost no selectable text was found."
            )
            return PdfExtractionResult(
                title=title,
                status="ocr_required",
                status_message=(
                    f"OCR is required for this document. {reason} "
                    "Scanned PDFs store pages as images rather than text; run OCR before reading or listening."
                ),
                page_count=doc.page_count,
                word_count=0,
                char_count=0,
                extracted_text="",
                pages=[],
            )

        return PdfExtractionResult(
            title=title,
            status="ready",
            status_message=f"Extracted {word_count:,} words across {doc.page_count} page(s).",
            page_count=doc.page_count,
            word_count=word_count,
            char_count=len(extracted_text),
            extracted_text=extracted_text,
            pages=structured_pages,
        )
    finally:
        doc.close()
