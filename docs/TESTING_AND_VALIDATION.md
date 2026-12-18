# Testing & Validation Report

## Automated Test Suites Executed
- **Backend (`pytest backend/tests -v`)**: 16 test cases covering Auth/RBAC, teacher consent gating, account deletion, upload security, Telugu->English cross-lingual RAG, insufficient-evidence abstention, subject isolation, persistent tutor session CRUD & feedback, multi-format assessment bank without duplicates, Mistake Detective, Teach-Back anti-filler evaluation, 28-game catalogue, and offline sync XP idempotency.
- **Cross-Lingual RAG Evaluation (`scripts/eval_rag.py`)**: Evaluates `Recall@5`, `MRR`, `Top-1 Citation Accuracy`, `Abstention Accuracy`, and query latency across `te`, `mixed_te_en`, `hi`, and `en` queries in `tests/eval_dataset.json`.
- **Live Server Smoke Test (`scripts/smoke_test.py`)**: Boots `uvicorn`, verifies `/health`, registration, demo seed, Telugu RAG citations, and `/games/catalogue`.
- **Frontend (`vitest run`)**: 7 tests verifying `LandingPage`, `AuthPage` Light/Dark toggles, `FloatingTutorAgent`, `ResourceVisualizer`, `AccessibilityPage` DOM tokens, `OfflinePage`, and `te`/`en`/`hi` translations.
- **Production Build (`tsc -b && vite build`)**: Strict TypeScript check and code-split Vite bundle build.
