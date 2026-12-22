# Four Core Modules — Verification & Test Report

**Date**: 2026-12-23  
**Environment**: Windows 11, Python 3.10.11, Node.js, Microsoft Edge (Playwright), Deterministic Development Mode (no live LLM keys in `.env`)

---

## 1. Automated Backend Verification (`pytest`)
Command: `backend\.venv\Scripts\python.exe -m pytest backend\tests -v`
- **Result**: **39 passed, 2 skipped** (`31.23s`)
  - `backend/tests/test_four_modules.py`: **4/4 passed**
    - `test_daily_mission_advances_on_tutor_chat_and_is_idempotent`
    - `test_curriculum_subject_detail_and_kanban_mastery_guard`
    - `test_tutor_teaching_modes_produce_distinct_deterministic_outputs`
    - `test_library_upload_inspect_transform_delete_and_isolation`
  - *Skipped (expected)*: `test_db_postgres_readiness.py` live server test (`POSTGRES_TEST_URL` unset) and `test_providers_step1.py` live provider test (`RUN_LIVE_AI_TESTS` unset).

## 2. Evaluation Benchmarks
- **RAG Benchmark (`scripts/eval_rag.py`)**: 24 queries — `recall_at_5: 1.0`, `mrr: 0.9762`, `top1_citation_accuracy: 0.9524`, `abstention_accuracy: 1.0`, `hallucination_rate: 0.0`.
- **Agent Benchmark (`scripts/eval_agent.py`)**: 11 cases — `intent_accuracy: 1.0`, `grounding_accuracy: 1.0`, `abstention_accuracy: 1.0`, `40` tool executions, `0` tool errors.
- **Comprehensive 10-Category Benchmark (`scripts/eval_comprehensive.py`)**: **28/28 passed (`1.0`)**.

## 3. Frontend Verification
- **TypeScript (`tsc --noEmit`)**: Passed (`exit 0`).
- **Vitest (`npm --prefix frontend test`)**: **1 test file passed, 11 tests passed** (`801ms`).
- **Production Build (`npm --prefix frontend run build`)**: Passed (`vite v5.4.21`, `built in 7.98s`).

## 4. Microsoft Edge Playwright E2E + Captured Screenshots
Command: `backend\.venv\Scripts\python.exe scripts\run_e2e.py`
- **Result**: **1 passed** (`12.7s`)
- **Verified Flows**:
  1. **Home / Dashboard**: Register, Path A onboarding skip, Learning Strategy panel, `"What would you like to learn today?"` submission.
  2. **My Learning**: All-India Curriculum Explorer stage/branch selection, clicking `Mathematics` -> chapter & objective panel (`Mathematics — Chapters & Learning Path`).
  3. **AI Tutor**: General Python lesson without PDF upload, `Deterministic Dev Mode` badge, `Quick Knowledge Check`, `Check Answer` -> updated topic mastery, `Save Lesson`, reload persistence.
  4. **My Library**: Seeding curated `Mathematics` guide, `Inspect` page preview, cited RAG Q&A in AI Tutor.
- **Captured Screenshots**:
  - `assets/screenshots/01-dashboard.png`
  - `assets/screenshots/02-my-learning.png`
  - `assets/screenshots/03-ai-tutor.png`
  - `assets/screenshots/04-my-library.png`
