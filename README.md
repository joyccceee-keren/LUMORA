# LUMORA — Inclusive Learning Content Tool

LUMORA is an accessibility-focused educational content platform designed to make written, audio, and video learning materials adaptable for students with visual and hearing impairments.

## Architecture

- **Frontend (`frontend/`)**: React + Vite + Tailwind CSS + React Router + Web SpeechSynthesis API + Web Speech API live microphone captioning.
- **Backend (`backend/`)**: Python + FastAPI + PyMuPDF (`fitz`) + SQLite (`backend/database/lumora.db`).

## Key Capabilities

- **PDF Extraction & Automatic OCR**: Extracts headings, paragraphs, and pages via PyMuPDF, and automatically runs local OCR (`rapidocr-onnxruntime`) on scanned image-only PDF pages.
- **AI Voice PDF Reader**: Listen to extracted PDFs in the Voice Reader (`/audio`) or Reading Studio (`/read`) with Play/Pause/Resume/Stop, Repeat, speed (`0.5x`–`2.0x`), volume, natural voice selection, live passage highlighting, and optional Cloud AI Neural TTS (`OPENAI_API_KEY`).
- **Voice Commands & Keyboard Parity**: Opt-in browser `SpeechRecognition` commands (`"Read this PDF"`, `"Read the next page"`, `"Go to the previous page"`, `"Pause reading"`, `"Continue reading"`, `"Repeat that"`, `"Read more slowly"`, `"Read faster"`, `"Stop reading"`, `"Explain this paragraph in simple words"`) with explicit microphone indicators and keyboard shortcuts (`Alt+P`, `Alt+S`, `Alt+R`, `Alt+←/→`, `Alt+-/=`, `Alt+E`, `Alt+M`).
- **Ask LUMORA**: Document-grounded Q&A, chapter summaries, key points, page revisions, and simple-language explanations (`/ask`) with one-click spoken playback.
- **Captions & Transcripts**: Audio/video playback with timed captions, `.vtt`/`.srt` import, and `.txt`/`.vtt`/`.srt` transcript downloads.

## Prerequisites

- Node.js 18+ and npm
- Python 3.11+

## Setup & Execution

### 1. Backend (FastAPI + PyMuPDF)

```powershell
cd backend
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

### 2. Frontend (React + Vite)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

## Speech-to-Text Configuration (Captions & Transcript Studio)

LUMORA never fabricates captions or transcripts. To enable automatic Speech-to-Text on uploaded audio and video files:

- **Option A (Cloud Whisper API)**: Copy `backend/.env.example` to `backend/.env` and set `OPENAI_API_KEY`.
- **Option B (Offline Local Whisper)**: Install `faster-whisper` inside `backend/.venv`.

If neither is configured, LUMORA stores uploaded media securely, explains the required configuration clearly, supports attaching real `.vtt` or `.srt` subtitle files, and offers browser microphone live captioning where supported.

## Accessibility Reference

LUMORA uses **WCAG 2.2 Level AA** as a design and testing reference, supporting distinct needs for low vision (typography scaling, spacing, light/dark/high-contrast themes), blindness (semantic landmarks, extracted heading hierarchy, keyboard navigation, live region announcements, SpeechSynthesis playback), and deaf/hard-of-hearing students (synchronized captions, searchable transcripts, and `.txt`/`.vtt`/`.srt` downloads).
