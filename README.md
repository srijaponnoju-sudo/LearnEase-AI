# LearnEase AI

**Understand in your language. Learn at your pace. Improve every day.**

An Adaptive, Multilingual, Accessible, Offline-First, and Gamified Learning Ecosystem engineered for the **GHCI 2027 Accessible Learning** problem statement.

---

## 1. Problem Statement & Target Learners
Millions of learners—especially Telugu-medium, Hindi-medium, and first-generation college students—face severe barriers when core educational textbooks, assignments, and technical terms exist primarily in English, alongside limited personal mentorship, low/intermittent internet connectivity, reading difficulties, and varied learning speeds.

LearnEase AI is **not a generic PDF chatbot**. It supports the complete learning cycle:
`UNDERSTAND → PERSONALISE → EXPLAIN → PRACTISE → EVALUATE → DIAGNOSE → IMPROVE → REMEMBER → MASTER`

## 2. Core Features Implemented
- **Public Landing Page (`/`) & Authenticated Workspace (`/dashboard`)**: Full pre-login product showcase (Hero, Problem/Solution, How It Works, Features, Educational Levels, Live Accessibility Preview, Learning Philosophy, Footer) leading into a cohesive registered learner workspace.
- **All-India Curriculum Coverage (Nursery to B.Tech)**: Structured hierarchy (`Education Level → Board/Institution → Class/Year → Stream → Subject`) covering **Nursery–Class 5**, **Class 6–10 (SSC State Board, CBSE NCERT, ICSE)**, **Intermediate (MPC, BiPC, CEC, MEC)**, **Diploma / Polytechnic (CSE, ECE, EEE, Mechanical, Civil)**, and **B.Tech Engineering (1st Year Common, CSE, AI & Data Science, ECE, EEE, Mechanical, Civil)** with cascading reset and 8+ discipline curated sample lessons (`Mathematics`, `Physics`, `Chemistry`, `Biology`, `History`, `Geography`, `Computer Science`, `Database Management Systems`).
- **Complete Light, Dark & High-Contrast UI/UX**: Instant theme switcher across Landing, Auth, Onboarding, and every workspace module with circular mastery/goal rings, grouped sidebar navigation, and semantic surface contrast tokens.
- **LearnEase AI Agent (`/tutor` + `/api/v1/agent/*`)**: Modular 15-step universal learning agent (`IntentClassifier`, `LearnerContextManager`, `TeachingPlanner`, 32-tool `ToolRegistry`/`ToolExecutor`, `SafetyValidator`, `LearningMemory`, `ResponseGenerator`, `BrowserWebSpeechAdapter`) supporting general topics without document uploads, structured lessons, inline practice checks, study plans, flashcards, mind maps, save-to-library, add-to-revision, and honest cross-session resume.
- **Provider-Independent AI Adapter (`ai_provider.py`)**: Supports Gemini, Groq, any OpenAI-compatible API, local OpenAI-compatible endpoints (e.g., Ollama), explicit primary -> fallback routing, health checks (`POST /api/v1/tutor/status/check`), secret sanitization, and clearly labeled `deterministic_development` mode.
- **Universal Two-Path Onboarding & Topic-Specific Mastery**: Start immediately (skip optional questions, zero academic requirement) or personalise with optional academic background; topic-specific demonstrated mastery, confidence %, and `evidence_summary` are tracked separately from onboarding comfort preferences.
- **Multilingual & Cross-Lingual Experience (`te`, `en`, `hi`)**: Interface localization in Telugu, Hindi, and English; ask questions in Telugu or mixed Tenglish over English textbooks and receive cited explanations preserving essential technical terms.
- **Document Intelligence & Honest OCR Fallback**: Supports `.pdf` (PyMuPDF), `.pptx` (python-pptx), `.docx` (python-docx), `.txt`/`.md`, and images (`.png`/`.jpg`/`.webp`). Automatically detects scanned pages, invokes Tesseract OCR, inspects installed `tessdata` packs honestly (warning if `tel`/`hin` packs are absent locally), and allows manual page-text correction and re-indexing.
- **Evidence-Grounded Hybrid RAG Tutor**: Combines FAISS dense similarity + BM25 lexical matching + cross-lingual STEM lexicon expansion + Reciprocal Rank Fusion (RRF), 5 selectable teaching personalities (`patient`, `visual`, `exam_coach`, `socratic`, `practical`), strict prompt-injection chunk isolation, and insufficient-evidence abstention (never fabricates citations).
- **Content Transformation & Trust Status**: Generates summaries, simple explanations, flashcards, 6-step Concept Bridges, Local Context analogies (markets, agriculture, household, etc.), Mind Maps, Formula Sheets, and Bilingual Glossaries with content reporting.
- **Adaptive Learning, Knowledge Graph & Planners**: Transparent 5-component mastery estimator, dynamic difficulty adjustment (`1–5`), NetworkX prerequisite knowledge graph, SM-2-style forgetting predictor, smart 7-day study planner with missed-task rescheduling.
- **Teach-Back AI & Mistake Detective**: Evaluates learner explanations in Telugu/Hindi/English (guarding against fluent nonsense without conceptual keywords), logs structured `MisconceptionRecord` diagnostics, and evaluates descriptive answers with partial credit.
- **Japan-Inspired & Engagement Modules**: Kaizen AI daily micro-targets, Hansei post-session reflections, Shuhari (`Shu`/`Ha`/`Ri`) progression, 4-column accessible Kanban board, XP/Level/Coins (non-monetary cosmetics & hints only), Badges, Daily Missions, and a modular **28-Game Educational Engine** + Puzzle/Riddle generator.
- **Accessibility (WCAG 2.2 AA Oriented) & Offline-First PWA**: Light/Dark/High-Contrast modes, font scaling (`100%–150%`), line-spacing slider, reduced-motion, simplified reading mode, browser TTS/STT capability detection, Service Worker shell caching, IndexedDB offline packs/quizzes, and deduplicated offline sync (`client_event_id`).
- **Role-Based Security & Consent-Gated Teacher Space**: JWT auth, `bcrypt` hashing, per-user document ownership checks, student consent required before mentor progress access, and personal data deletion.

## 3. Architecture & Technology Stack
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Recharts, `idb` (IndexedDB), Service Worker PWA, Vitest + React Testing Library.
- **Backend**: Python 3.10+, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic (SQLite local default, PostgreSQL/Supabase ready via `DATABASE_URL`).
- **Document & AI/RAG**: PyMuPDF (`pymupdf`), `python-pptx`, `python-docx`, `pytesseract`, `faiss-cpu`, `rank-bm25`, `scikit-learn`, `networkx`, `httpx` (pluggable `GeminiProvider`, `GroqProvider`, and labeled `DeterministicFallback`).

## 4. Local Setup Instructions

### Prerequisites
- Python `3.10+`
- Node.js `20+` and `npm`
- Optional: Tesseract OCR (`C:\Program Files\Tesseract-OCR\tesseract.exe`) for scanned PDFs/images
- Optional: Free-tier `GEMINI_API_KEY` or `GROQ_API_KEY` in `.env` (leave blank to run Deterministic Sample/Offline Mode)

### Environment Configuration
```powershell
Copy-Item .env.example .env
```

### One-Command Startup (Tested on Windows PowerShell)
Starts both FastAPI (port `8000`) and Vite (port `5173`) after applying Alembic migrations:
```powershell
powershell -ExecutionPolicy Bypass -File scripts\start_learnease.ps1 -OpenBrowser
```
Stop both local servers cleanly:
```powershell
powershell -ExecutionPolicy Bypass -File scripts\stop_learnease.ps1
```

### Manual Two-Terminal Setup & Run (VS Code)
#### Terminal 1 — Backend (FastAPI on port `8000`)
```powershell
python -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Push-Location backend
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
Verify backend health at `http://127.0.0.1:8000/health` (Swagger UI: `http://127.0.0.1:8000/docs`). Press `Ctrl+C` in Terminal 1 to stop.

#### Terminal 2 — Frontend (Vite on port `5173`)
```powershell
npm --prefix frontend install
Set-Location frontend
npm run dev
```
Open `http://localhost:5173` in Microsoft Edge. Press `Ctrl+C` in Terminal 2 to stop. See [docs/LOCAL_RUN_GUIDE.md](docs/LOCAL_RUN_GUIDE.md) and [docs/LOCAL_DEMO_GUIDE.md](docs/LOCAL_DEMO_GUIDE.md) for the complete VS Code setup and demo walkthrough.

### Troubleshooting (Windows)
- **ExecutionPolicy error running `.ps1` scripts**: Use `powershell -ExecutionPolicy Bypass -File scripts\start_learnease.ps1`.
- **Port `8000` or `5173` already in use**: Run `powershell -ExecutionPolicy Bypass -File scripts\stop_learnease.ps1` and retry.
- **Database schema out of date**: Run `.\.venv\Scripts\alembic.exe upgrade head` inside `backend\`.
- **API calls fail / CORS error**: Ensure backend runs on `127.0.0.1:8000`, frontend runs on `localhost:5173`, and `ALLOWED_ORIGINS` in `.env` includes `http://localhost:5173,http://127.0.0.1:5173`.
- **Deterministic Mode badge shown**: This is expected when no live LLM key (`GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENAI_COMPATIBLE_API_KEY`, or `LOCAL_LLM_BASE_URL`) is set in `.env`.

## 5. Testing & Evaluation
```powershell
# Backend unit & integration tests
backend\.venv\Scripts\python.exe -m pytest backend\tests -v

# Cross-lingual 24-query RAG evaluation benchmark (+ writes docs/RAG_EVALUATION_REPORT.md)
backend\.venv\Scripts\python.exe scripts\eval_rag.py --write-report

# LearnEase AI Agent orchestration & tool evaluation benchmark
backend\.venv\Scripts\python.exe scripts\eval_agent.py

# Comprehensive 10-category Part 3 evaluation benchmark
backend\.venv\Scripts\python.exe scripts\eval_comprehensive.py

# Live uvicorn smoke test
backend\.venv\Scripts\python.exe scripts\smoke_test.py

# Microsoft Edge Playwright browser E2E test (isolated temp DB)
backend\.venv\Scripts\python.exe scripts\run_e2e.py

# Frontend tests, type check & production build
npm --prefix frontend test
frontend\node_modules\.bin\tsc.cmd --noEmit
npm --prefix frontend run build
```

## 6. Documentation Index
All product, architecture, agent, tool-registry, provider, RAG evaluation, database, API, adaptive, accessibility, offline, security, testing, deployment, pilot, and demo documentation lives in [`docs/`](docs/AGENT_ARCHITECTURE.md).

## 7. Known Limitations & Roadmap
See [KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md) and [ROADMAP.md](docs/ROADMAP.md) for current constraints (including missing local Telugu/Hindi Tesseract tessdata packs and deterministic fallback behavior when API keys are absent).

## 8. Contributing & License
See [CONTRIBUTING.md](CONTRIBUTING.md) and [LICENSE](LICENSE).
