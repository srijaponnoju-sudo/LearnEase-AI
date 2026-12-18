# Product Architecture (LearnEase AI)

## Cohesive Learning Journey
`DISCOVER (LandingPage /) → REGISTER (/auth) → PERSONALISE & DIAGNOSE (/onboarding) → LEARN (/dashboard, /my-learning, /library) → UNDERSTAND (/tutor + FloatingTutorAgent) → PRACTISE & EVALUATE (/practice, /games) → IDENTIFY WEAKNESSES (/intelligence) → REVISE (/revision, /offline) → MASTER (/analytics)`

## System Layers
- **Frontend (`frontend/src/`)**: React 18 + TypeScript + Vite + Tailwind CSS + Recharts + `idb` IndexedDB + Service Worker PWA. Single cohesive CSS variable token system (`index.css`) supporting Light, Dark, and High-Contrast modes globally.
- **Backend (`backend/app/`)**: FastAPI + Pydantic v2 + SQLAlchemy 2.0 + Alembic migrations (`96dce80917c3` -> `f115a439dc7c`).
- **Modular Services**: `auth_service`, `curriculum_catalog`, `document_service`, `cross_lingual`, `rag_service`, `ai_provider`, `tutor_service`, `knowledge_graph`, `adaptive_service`, `evaluation_service`, `engagement_service`, `game_engine`, `offline_sync`, `teacher_admin_service`.
