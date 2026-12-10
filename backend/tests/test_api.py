import io
import struct
import sys
import unittest
from pathlib import Path

import pymupdf
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from database.db import init_db
from main import app


def make_text_pdf_bytes() -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Accessible Biology Notes", fontsize=20)
    page.insert_text(
        (72, 110),
        "Cells are the fundamental units of life. Structured text enables reading tools and speech synthesis.",
        fontsize=12,
    )
    page2 = doc.new_page()
    page2.insert_text((72, 72), "Summary Section", fontsize=18)
    page2.insert_text((72, 110), "This second page verifies multi-page extraction in LUMORA.", fontsize=12)
    data = doc.tobytes()
    doc.close()
    return data


def make_scanned_like_pdf_bytes() -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    # Draw vector shape with zero text layer to simulate a scanned page
    page.draw_rect(pymupdf.Rect(50, 50, 300, 300), color=(0, 0, 0), fill=(0.9, 0.9, 0.9))
    data = doc.tobytes()
    doc.close()
    return data


def make_minimal_wav_bytes() -> bytes:
    sample_rate = 8000
    num_samples = 800
    data_size = num_samples * 2
    header = struct.pack(
        "<4sI4s4sIHHIIHH4sI",
        b"RIFF",
        36 + data_size,
        b"WAVE",
        b"fmt ",
        16,
        1,
        1,
        sample_rate,
        sample_rate * 2,
        2,
        16,
        b"data",
        data_size,
    )
    return header + (b"\x00\x00" * num_samples)


class LumoraApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_db()
        cls.client = TestClient(app)

    def test_health(self):
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["status"], "ok")
        self.assertIn("stt", body)

    def test_pdf_upload_extraction_and_cleanup(self):
        pdf_bytes = make_text_pdf_bytes()
        res = self.client.post(
            "/api/documents/upload",
            files={"file": ("biology_notes.pdf", io.BytesIO(pdf_bytes), "application/pdf")},
            data={"title": "Biology Notes Test"},
        )
        self.assertEqual(res.status_code, 201, res.text)
        body = res.json()
        doc_id = body["id"]
        try:
            self.assertEqual(body["status"], "ready")
            self.assertEqual(body["pageCount"], 2)
            self.assertGreater(body["wordCount"], 15)
            self.assertIn("Accessible Biology Notes", body["extractedText"])
            self.assertEqual(len(body["pages"]), 2)

            fetched = self.client.get(f"/api/documents/{doc_id}")
            self.assertEqual(fetched.status_code, 200)
        finally:
            del_res = self.client.delete(f"/api/documents/{doc_id}")
            self.assertEqual(del_res.status_code, 200)

    def test_scanned_pdf_flags_ocr_required(self):
        pdf_bytes = make_scanned_like_pdf_bytes()
        res = self.client.post(
            "/api/documents/upload",
            files={"file": ("scanned_handout.pdf", io.BytesIO(pdf_bytes), "application/pdf")},
        )
        self.assertEqual(res.status_code, 201, res.text)
        body = res.json()
        try:
            self.assertEqual(body["status"], "ocr_required")
            self.assertIn("OCR", body["statusMessage"])
        finally:
            self.client.delete(f"/api/documents/{body['id']}")

    def test_invalid_pdf_signature_rejected(self):
        res = self.client.post(
            "/api/documents/upload",
            files={"file": ("fake.pdf", io.BytesIO(b"not a real pdf"), "application/pdf")},
        )
        self.assertEqual(res.status_code, 400)

    def test_media_upload_captions_import_and_transcript_export(self):
        wav_bytes = make_minimal_wav_bytes()
        res = self.client.post(
            "/api/media/upload",
            files={"file": ("lecture_clip.wav", io.BytesIO(wav_bytes), "audio/wav")},
            data={"title": "Test Lecture Audio"},
        )
        self.assertEqual(res.status_code, 201, res.text)
        body = res.json()
        media_id = body["id"]
        try:
            self.assertIn(body["status"], {"configuration_required", "ready"})

            vtt_content = "WEBVTT\n\n00:00:00.000 --> 00:00:02.500\nWelcome to LUMORA accessibility testing.\n"
            cap_res = self.client.post(
                f"/api/media/{media_id}/captions",
                files={"file": ("captions.vtt", io.BytesIO(vtt_content.encode("utf-8")), "text/vtt")},
            )
            self.assertEqual(cap_res.status_code, 200, cap_res.text)
            cap_body = cap_res.json()
            self.assertEqual(cap_body["status"], "ready")
            self.assertEqual(len(cap_body["segments"]), 1)

            for fmt in ("txt", "vtt", "srt"):
                dl = self.client.get(f"/api/media/{media_id}/transcript?format={fmt}")
                self.assertEqual(dl.status_code, 200)
                self.assertIn("Welcome to LUMORA", dl.text)
        finally:
            self.client.delete(f"/api/media/{media_id}")

    def test_preferences_round_trip(self):
        get_res = self.client.get("/api/preferences")
        self.assertEqual(get_res.status_code, 200)
        original = get_res.json()["settings"]

        updated = {**original, "fontSize": 22, "highContrast": True}
        put_res = self.client.put("/api/preferences", json=updated)
        self.assertEqual(put_res.status_code, 200)
        self.assertEqual(put_res.json()["settings"]["fontSize"], 22)

        # Restore original preferences
        self.client.put("/api/preferences", json=original)

    def test_health_includes_ocr_tts_ai_and_stt(self):
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        for key in ("ocr", "tts", "ai", "stt"):
            self.assertIn(key, body)

    def test_ask_lumora_grounded_and_missing_info(self):
        pdf_bytes = make_text_pdf_bytes()
        up = self.client.post(
            "/api/documents/upload",
            files={"file": ("biology_qa.pdf", io.BytesIO(pdf_bytes), "application/pdf")},
            data={"title": "Biology Q&A"},
        )
        self.assertEqual(up.status_code, 201)
        doc_id = up.json()["id"]
        try:
            summary_res = self.client.post(
                "/api/assistant/ask",
                json={"documentId": doc_id, "question": "Summarize this chapter."},
            )
            self.assertEqual(summary_res.status_code, 200)
            summary_body = summary_res.json()
            self.assertTrue(summary_body["grounded"])
            self.assertTrue(len(summary_body["answer"]) > 10)

            match_res = self.client.post(
                "/api/assistant/ask",
                json={"documentId": doc_id, "question": "What does the document say about cells?"},
            )
            self.assertEqual(match_res.status_code, 200)
            self.assertTrue(match_res.json()["grounded"])
            self.assertIn("Cells", match_res.json()["answer"])

            missing_res = self.client.post(
                "/api/assistant/ask",
                json={"documentId": doc_id, "question": "What is the population of Mars in 2099?"},
            )
            self.assertEqual(missing_res.status_code, 200)
            self.assertFalse(missing_res.json()["grounded"])
            self.assertIn("could not find", missing_res.json()["answer"].lower())
        finally:
            self.client.delete(f"/api/documents/{doc_id}")

    def test_tts_status_and_unconfigured_speak(self):
        status_res = self.client.get("/api/tts/status")
        self.assertEqual(status_res.status_code, 200)
        status_body = status_res.json()
        self.assertIn("neuralTtsConfigured", status_body)
        if not status_body["neuralTtsConfigured"]:
            speak_res = self.client.post("/api/tts/speak", json={"text": "Hello LUMORA"})
            self.assertEqual(speak_res.status_code, 503)


if __name__ == "__main__":
    unittest.main()
