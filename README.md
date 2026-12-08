# LUMORA — Inclusive Learning Content Tool

LUMORA is an accessibility-focused educational content platform designed to make written, audio, and video learning materials adaptable for students with visual and hearing impairments.

## Architecture

- **Frontend (`frontend/`)**: React + Vite + Tailwind CSS + React Router + Web SpeechSynthesis API + Web Speech API live microphone captioning.
- **Backend (`backend/`)**: Python + FastAPI + PyMuPDF (`fitz`) + SQLite (`backend/database/lumora.db`).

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
