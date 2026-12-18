# Testing Strategy

## 1. Backend Automated Suite (`pytest`)
- `backend/tests/test_auth_rbac.py`: Role-escalation protection, onboarding & accessibility persistence, consent-gated teacher visibility (grant/revoke), personal account deletion.
- `backend/tests/test_documents_rag.py`: Extension/magic-byte validation, document ownership isolation, Telugu->English cross-lingual RAG citation verification, insufficient-evidence abstention, content transformation persistence.
- `backend/tests/test_adaptive_evaluation.py`: Mistake Detective & misconception logging, difficulty adaptation, NetworkX graph integrity, Teach-Back anti-fluency-gaming check (Telugu vs English filler), Hansei/Kanban/Study Plan.
- `backend/tests/test_games_offline_sync.py`: 28-game catalogue integrity, puzzle generator validation, offline sync idempotency preventing duplicate XP.

## 2. Cross-Lingual RAG Evaluation (`scripts/eval_rag.py`)
Evaluates `Recall@5`, `MRR`, Top-1 citation accuracy, abstention accuracy, and latency across Telugu, mixed Tenglish, Hindi, and English queries on `tests/eval_dataset.json`.

## 3. Frontend Suite (`vitest` + React Testing Library)
Tests authentication/validation states, multilingual translation dictionaries (`te`/`en`/`hi`), accessibility class toggles (`high-contrast`, `reduced-motion`), and production TypeScript + Vite build (`tsc -b && vite build`).
