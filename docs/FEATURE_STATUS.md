# Feature Status Summary (Post-Rehabilitation)

| Feature Area | Status | Notes |
| :--- | :--- | :--- |
| Public Landing Page (`/`) | **VERIFIED** | Hero, Problem/Solution, How It Works, Features, Levels, Accessibility Preview, Philosophy, Footer. |
| Auth & Cascading Onboarding | **VERIFIED** | JWT + bcrypt, `education_level_id -> board -> class -> stream -> subjects` reset & persistence. |
| Multi-Discipline Curriculum & Subject Isolation | **VERIFIED** | 8+ curated disciplines + Nursery-to-B.Tech tree; subject-scoped RAG & assessments. |
| Student Dashboard (`/dashboard`) | **VERIFIED** | Persisted daily summary, subject-wise progress, recent assessments/resources, Kaizen, missions. |
| Document Library & Visual Studio (`/library`) | **VERIFIED** | Multi-format extraction, processing statuses, search, retry, manual OCR fix, interactive `ResourceVisualizer`. |
| RAG Tutor & Floating AI Agent (`/tutor`) | **VERIFIED** | Persisted session CRUD, feedback, citations, abstention, contextual triggers. |
| Adaptive Engine, Knowledge Graph, Assessments, Teach-Back | **VERIFIED** | Multi-format questions, Mistake Detective, anti-filler Teach-Back, NetworkX DAG. |
| Planner, Kanban (`To Learn`/`Learning`/`Practising`/`Mastered`), 28 Games | **VERIFIED** | Real DB persistence, non-monetary coins, idempotent XP. |
| Accessibility & Offline PWA | **TESTED / VERIFIED** | Light/Dark/High-Contrast, font scale, honest TTS voice check, IndexedDB packs & idempotent sync. |
| Mentor Consent & Executive Report (`/teacher`, `/analytics`) | **VERIFIED** | Student consent gating + JSON Executive Report export. |
