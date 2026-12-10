import importlib.util
import threading
from typing import Any

import pymupdf

_ocr_lock = threading.Lock()
_ocr_engine: Any = None
_ocr_init_failed = False


def get_ocr_status() -> dict[str, Any]:
    """Report OCR availability without loading heavy ONNX models unnecessarily."""
    available = importlib.util.find_spec("rapidocr_onnxruntime") is not None
    return {
        "available": available,
        "engine": "rapidocr-onnxruntime" if available else None,
    }


def _get_engine():
    global _ocr_engine, _ocr_init_failed
    if _ocr_engine is not None:
        return _ocr_engine
    if _ocr_init_failed:
        return None

    with _ocr_lock:
        if _ocr_engine is not None:
            return _ocr_engine
        if _ocr_init_failed:
            return None
        try:
            from rapidocr_onnxruntime import RapidOCR  # type: ignore

            _ocr_engine = RapidOCR()
            return _ocr_engine
        except Exception:
            _ocr_init_failed = True
            return None


def ocr_pdf_page(page: pymupdf.Page) -> list[dict[str, str]]:
    """Render a PyMuPDF page and extract text blocks via OCR, returning structured blocks."""
    engine = _get_engine()
    if engine is None:
        return []

    try:
        pix = page.get_pixmap(matrix=pymupdf.Matrix(2.2, 2.2), alpha=False)
        img_bytes = pix.tobytes("png")
        result, _ = engine(img_bytes)
        if not result:
            return []

        # RapidOCR returns list of [box, text, score]; sort top-to-bottom, left-to-right
        lines: list[tuple[float, float, str]] = []
        for item in result:
            if not item or len(item) < 2:
                continue
            box, text = item[0], str(item[1]).strip()
            if not text:
                continue
            try:
                y_top = float(box[0][1])
                x_left = float(box[0][0])
            except Exception:
                y_top, x_left = 0.0, 0.0
            lines.append((y_top, x_left, text))

        if not lines:
            return []

        lines.sort(key=lambda t: (round(t[0] / 14.0), t[1]))

        # Group nearby lines into readable paragraphs
        blocks: list[dict[str, str]] = []
        current_group: list[str] = []
        last_y = lines[0][0]

        for y_top, _x, text in lines:
            if current_group and abs(y_top - last_y) > 36:
                joined = " ".join(current_group).strip()
                if joined:
                    blocks.append({"type": "paragraph", "text": joined})
                current_group = [text]
            else:
                current_group.append(text)
            last_y = y_top

        if current_group:
            joined = " ".join(current_group).strip()
            if joined:
                blocks.append({"type": "paragraph", "text": joined})

        return blocks
    except Exception:
        return []
