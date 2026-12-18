# System Architecture

## High-Level Component Layout
```
React + TypeScript + Tailwind PWA (frontend/)
   ├── Context & Accessibility Engine (Light/Dark/High-Contrast, Font Scale, Reduced Motion)
   ├── Offline Layer (Service Worker + IndexedDB packs + client_event_id sync queue)
   └── Versioned REST Client (/api/v1/*)
           │
           ▼
FastAPI Modular Backend (backend/app/)
   ├── api/v1/          -> Thin HTTP routers with Pydantic validation & SlowAPI rate limits
   ├── core/            -> Config, bcrypt+JWT security, RBAC dependencies, structured JSON logging
   ├── db/ & models/    -> SQLAlchemy 2.0 ORM + Alembic migrations (SQLite dev / PostgreSQL prod)
   └── services/
       ├── document_service.py     (PDF/PPTX/DOCX/TXT/Image parsing, OCR fallback, chunking)
       ├── cross_lingual.py        (Unicode normalization, script detection, STEM lexicon bridge)
       ├── rag_service.py          (Abstract VectorStore -> FAISS + BM25 + RRF + abstention)
       ├── ai_provider.py          (Gemini / Groq / DeterministicFallback adapter)
       ├── tutor_service.py        (5 teaching modes, citations, content transformations)
       ├── knowledge_graph.py      (NetworkX prerequisite DAG)
       ├── adaptive_service.py     (Mastery formula, difficulty adaptation, SM-2, Kaizen, Hansei)
       ├── evaluation_service.py   (Mistake Detective, Teach-Back rubric, Descriptive Evaluator)
       ├── engagement_service.py   (XP, levels, non-monetary coins, badges, daily missions)
       ├── game_engine.py          (28-game catalogue across 8 mechanics + Puzzle Generator)
       ├── offline_sync.py         (Idempotent batch deduplication)
       └── teacher_admin_service.py(Consent-gated mentor & admin operations)
```
