# Four Core Modules — Complete Functionality Audit

**Date**: 2026-12-23  
**Repository**: `https://github.com/srijaponnoju-sudo/LearnEase-AI.git`  
**Baseline Commit**: `da6d823`

This audit traces every visible control, field, API call, and database persistence path across the four core modules:
1. **Home / Dashboard** (`/dashboard`)
2. **My Learning / All-India Curriculum Explorer** (`/my-learning`)
3. **AI Tutor — Universal AI Learning Agent** (`/tutor`)
4. **My Library** (`/library`)

---

## Module 1: Home / Dashboard (`frontend/src/pages/DashboardPage.tsx`)

| Component / Field | Expected Behaviour | Actual Behaviour (Baseline) | Root Cause | Backend / DB Involvement | Required Fix | Proving Test |
|---|---|---|---|---|---|---|
| Universal learning input (`#learn-today-input`) | Validate non-empty input (or fall back to `subject_goal`) and open AI Tutor with prompt & language | Submitting empty input with empty `subject_goal` navigated to `/tutor?prompt=` with blank prompt | Missing client validation in `handleLearnTodaySubmit` | None (frontend routing) | Validate non-empty prompt and show clear inline guidance if blank | Vitest + Edge E2E Journey 1 |
| Daily Mission: `learn_concept` ("Ask 1 grounded question or study 1 chapter") | Asking a question in AI Tutor advances and persists `learn_concept` mission and awards XP once/day | Only `offline_sync.py` called `award_activity(..., mission_code="learn_concept")`; `LearningAgent` never awarded it | Missing `award_activity` hook in `learning_agent.py` | `daily_missions` & `gamification_wallets` tables | Call `award_activity(db, user_id, ..., mission_code="learn_concept")` in `LearningAgent.run` for non-clarification turns | Backend pytest `test_four_modules.py` |
| Learning Strategy View | Explainable stage-by-stage learning plan (`Understand → Diagnose → Learn → Practise → Evaluate → Revise → Master`) grounded in real history | Recommendations & Kaizen cards existed, but no unified Learning Strategy tracker connected them | Missing strategy summary section in `DashboardPage.tsx` | `/analytics/overview`, `/recommendations`, `/revision/due`, `/profile` | Add Learning Strategy panel with honest zero-history fallback vs evidence-backed next step | Vitest + Edge E2E Journey 1 |

---

## Module 2: My Learning / Curriculum Explorer (`frontend/src/pages/MyLearningPage.tsx`, `frontend/src/components/CurriculumBrowser.tsx`)

| Component / Field | Expected Behaviour | Actual Behaviour (Baseline) | Root Cause | Backend / DB Involvement | Required Fix | Proving Test |
|---|---|---|---|---|---|---|
| Subject cards in `MyLearningPage` | Clicking a subject loads chapters/topics/objectives and lets learner open AI Tutor or Practice | Subjects rendered without any `Study` button or click handler on `MyLearningPage` | `MyLearningPage.tsx` omitted `onSelectSubject` prop on `<CurriculumBrowser />` | `GET /api/v1/learning/curriculum/catalog` | Add `GET /api/v1/curriculum/subject-detail`, render interactive chapter/topic drawer inside `CurriculumBrowser`, and wire `onSelectSubject` on `MyLearningPage` | Backend pytest + Vitest + Edge E2E Journey 2 |
| `Load ... Guide` button | Load sample guide for selected stage/branch with error handling and navigation to Library/Tutor | No `try/catch` error handling; no link to inspect the newly loaded guide | `onLoadSampleChapter` only showed a toast on success | `POST /api/v1/documents/demo-seed` | Wrap in `try/catch`, show clear error feedback on failure, and link directly to `/library` | Vitest + Edge E2E Journey 2 |
| Kanban Board (`MASTERED` column) | Status transitions driven by learning/assessment evidence, not arbitrary manual click | Learner could manually move any topic with 0% mastery directly to `MASTERED` | `moveCard` allowed unguarded `kanban_status = "mastered"` | `PATCH /api/v1/learning/kanban` + `topic_mastery` | Guard `MASTERED` transition unless `estimated_mastery >= 0.7` (both frontend & backend) and display empty-state CTA | Backend pytest + Vitest |

---

## Module 3: AI Tutor (`frontend/src/pages/TutorPage.tsx`, `backend/app/services/agent/response_generator.py`)

| Component / Field | Expected Behaviour | Actual Behaviour (Baseline) | Root Cause | Backend / DB Involvement | Required Fix | Proving Test |
|---|---|---|---|---|---|---|
| Teaching Style selector (`patient`, `visual`, `exam_coach`, `socratic`, `practical`) | Selected style shapes the generated explanation and follow-up | In `deterministic_development` mode, `TEACHING_MODE_GUIDE` was only sent in `system_prompt` for live LLMs, not `_build_fallback_text` | `_build_fallback_text` ignored `ctx.preferred_teaching_mode` except printing its name | `agent_sessions` + `ResponseGenerator` | Tailor deterministic explanation framing, tips, and follow-up question per `teaching_mode` | Backend pytest + Edge E2E Journey 3 |
| URL query parameters (`/tutor?prompt=...&subject=...&doc_id=...`) | Opening `/tutor` from Curriculum or Library pre-fills topic, subject, and document context | Only `prompt` was read from `useSearchParams()`; `doc_id` and `subject` were ignored | `TutorPage.tsx` did not initialize `selectedDocId`/`selectedSubject` from search params | `GET /api/v1/documents`, `POST /api/v1/agent/chat` | Read `doc_id` and `subject` from query params in `TutorPage.tsx` | Vitest + Edge E2E |

---

## Module 4: My Library (`frontend/src/pages/LibraryPage.tsx`, `backend/app/api/v1/documents.py`)

| Component / Field | Expected Behaviour | Actual Behaviour (Baseline) | Root Cause | Backend / DB Involvement | Required Fix | Proving Test |
|---|---|---|---|---|---|---|
| `Delete` document button | Ask confirmation, delete user's document & chunks, handle errors gracefully | Deleted immediately with no confirmation and no `try/catch` error handling | Missing `window.confirm` and `try/catch` in `handleDeleteDoc` | `DELETE /api/v1/documents/{doc_id}` | Add confirmation prompt, `try/catch` error toast, and clean UI state update | Vitest + Edge E2E Journey 4 |
| `Inspect` document button | Show document metadata, loading state, error recovery, and extracted pages | No loading indicator, no `try/catch`, no metadata summary (`file_type`, `language_detected`, `ocr_used`, `trust_status`) | `inspectDoc` lacked loading/error state and metadata header | `GET /api/v1/documents/{doc_id}/pages` | Add loading/error state, metadata pills, and empty-page notice | Vitest + Edge E2E Journey 4 |
| Document Transformation (`TRANSFORM_TYPES`) | Generate summaries, flashcards, mind maps, practice questions, etc. | `practice_questions` was missing from `TRANSFORM_TYPES` UI list despite backend support | Omitted from `TRANSFORM_TYPES` constant in `LibraryPage.tsx` | `POST /api/v1/library/transform` | Add `['practice_questions', 'Practice Questions']` to `TRANSFORM_TYPES` | Backend pytest + Vitest |
