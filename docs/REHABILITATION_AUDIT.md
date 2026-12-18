# LearnEase AI — Baseline Rehabilitation Audit (Phase 0)

**Audit Date:** 2026-12-19  
**Repository:** `https://github.com/srijaponnoju-sudo/LearnEase-AI` (`C:\Users\PONNOJU SRIJA\Desktop\LearnEase-AI`)  
**Baseline Test Run:** `pytest backend/tests -v` -> **13 passed**; `vitest run` -> **4 passed**; `learnease.db` inspected (`1` user, `Undergraduate` profile, `Sample Foundation Textbook (Demo Mode)`).

---

## 1. Root-Cause Diagnosis: Why Biology / Generic STEM Dominated

1. **Default Sample Chapter Ordering (`sample_content.py`, `learnease.db`)**: `SAMPLE_DEMO_CHAPTERS[0]` was `Chapter 1: Photosynthesis & Plant Nutrition`, which seeded as Document #1 for early onboarding runs before stream-specific routing existed.
2. **Flat `LearnerProfile` Schema (`models.py`)**: `LearnerProfile` stored only free-text `education_level` (`String(50)`) and `subject_goal` (`String(120)`), with no structured `education_level_id`, `board_id`, `class_or_year`, `stream_id`, or `selected_subjects_json` for cascading filters.
3. **Unfiltered Retrieval (`rag_service.py`)**: `retrieve_relevant_chunks()` filtered only by `owner_id`, `document_id`, and `chapter`—never by `subject`—allowing cross-subject passage retrieval when querying across documents.
4. **Hardcoded Biology Defaults in Practice, Games & Puzzle Generator**:
   - `PracticePage.tsx` initialized Teach-Back/Descriptive defaults (`Ohm's Law` descriptive prompt only) and `Assessments` lacked full subject/type isolation (MCQ, True/False, Fill in the Blank, Match, Short/Descriptive, Numerical, Coding).
   - `game_engine.py` `generate_puzzle_or_riddle()` defaulted `subject="Science", topic="Photosynthesis"` and `CHALLENGE_BANK["multiple_choice"][0]` was Photosynthesis.
   - Sample lessons did not yet cover all 8 core disciplines (`Mathematics: Linear equations`, `Physics: Newton's laws of motion`, `Chemistry: Atomic structure`, `Biology: Human digestive system`, `History: Indian freedom movement`, `Geography: Water cycle`, `Computer Science: Data structures`, `Engineering: Database fundamentals`).

---

## 2. Module-by-Module Audit Matrix

| Module | Existing Implementation | Working | Broken / Missing / Misleading | API / DB Dependencies | Decision & Required Corrections |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Public Landing Page** | None (`/` redirects to `/auth`) | N/A | **Missing**: No pre-auth landing page (Hero, Problem/Solution, How It Works, Features, Levels, Accessibility, Kaizen, Footer). | None | **ADD**: Build `/` public LandingPage; move Dashboard to `/dashboard` (while keeping authenticated `/` smart redirect or `/dashboard`). |
| **Auth & Onboarding** | `auth.py`, `auth_service.py`, `AuthPage.tsx`, `OnboardingPage.tsx` | Register, login, JWT, bcrypt, account delete work. | **Incomplete**: Profile lacks `preferred_name`, `board_id`, `class_or_year`, `stream_id`, `selected_subjects`, `additional_languages`. Onboarding skips cascading reset when level changes. | `users`, `learner_profiles`, Alembic migration | **REPAIR**: Extend `LearnerProfile` + migration; build strict conditional cascading onboarding (`Nursery–5`, `6–10 SSC/CBSE`, `Inter`, `Diploma`, `B.Tech`). |
| **Curriculum & Content** | `curriculum_catalog.py`, `sample_content.py` | Basic 6-stage tree exists. | **Incomplete / Biology bias**: Missing stable IDs (`education_level_id`, `board_id`, `stream_id`, `subject_id`), missing 8-discipline sample lessons (`Newton's laws`, `Atomic structure`, `Digestive system`, `Freedom movement`, `Water cycle`, etc.), missing source verification tags. | `documents`, `document_chunks`, `learner_profiles` | **REPAIR**: Create hierarchical curriculum engine with stable IDs, cascading clearing, strict subject isolation, and 8-discipline verified sample lessons. |
| **Student Dashboard** | `DashboardPage.tsx` | Real KPI cards, Kaizen, missions, rings. | **Incomplete**: Shows only aggregate counts; missing subject-wise progress breakdown, today/upcoming/overdue task split, recent assessments/saved resources feed, and clean Resume Learning action. | `/analytics/overview`, `/gamification/summary`, `/recommendations`, `/learning/study-plan` | **REPAIR**: Connect all 6 required dashboard sections strictly to persisted DB activity with honest empty states. |
| **Document Library** | `documents.py`, `document_service.py`, `LibraryPage.tsx` | Upload validation, PDF/PPTX/DOCX/TXT/Image parsing, OCR capability check, manual page edit. | **Incomplete**: Lacks explicit status (`uploaded`/`processing`/`indexed`/`partially_processed`/`failed`/`requires_correction`), search input, retry processing, and subject tagging metadata on chunks. | `documents`, `document_pages`, `document_chunks` | **REPAIR**: Add `processing_status` + `subject_id` metadata, search filter, retry endpoint, and clear status badges. |
| **RAG & AI Tutor** | `rag_service.py`, `tutor_service.py`, `ai_provider.py`, `TutorPage.tsx` | Hybrid FAISS+BM25+RRF, abstention, 5 personalities, prompt-injection XML tags. | **Incomplete**: Retrieval ignores `subject` filter; `TutorPage` does not reload persisted `LearningSession` messages on refresh; no session rename/delete/clear, no message copy/retry/feedback; **no floating AI Chatbot Agent** or "Ask About This Question" button. | `learning_sessions`, `chat_messages`, `source_citations` | **REPAIR & ADD**: Subject-scoped RAG, full session CRUD + feedback endpoints, floating `LearnEase AI Tutor` widget + contextual `Ask AI` hooks. |
| **Transformation & Visual Studio** | `transform_document_content`, `LibraryPage.tsx` | Generates 9+ resource types and saves to DB. | **Broken UX**: `LibraryPage` displays raw `JSON.stringify()` in `<pre>`; lacks subject-specific structured visual diagrams (Force diagram, Atomic model, Algebra graph, CS flow, ER diagram) and clean formatted Flashcards/Glossary/Formula sheets. | `generated_resources`, `flashcards` | **REPAIR**: Build dedicated Transformation & Visual Learning cards + validated subject-specific SVG/Mermaid visualizers. |
| **Adaptive & Knowledge Graph** | `adaptive_service.py`, `knowledge_graph.py`, `IntelligencePage.tsx` | 5-weight mastery formula, NetworkX DAG, misconceptions. | **Incomplete**: Knowledge graph only filters by display string, needs strict subject boundaries & circular-check validation; mastery view needs difficulty 1–5 + recency clarity. | `topic_mastery`, `misconception_records` | **REPAIR**: Enforce DAG acyclicity + subject-scoped traversal + clear difficulty progression & mastery transparency. |
| **Assessments, Mistake Detective, Teach-Back** | `evaluation_service.py`, `PracticePage.tsx` | Grading, misconception logging, anti-filler Teach-Back. | **Incomplete**: Practice bank skewed to MCQ; lacks True/False, Fill-the-Blank, Match, Short/Descriptive, Numerical, Coding types tied to active subject/chapter + "Ask AI about this question" button. | `assessment_attempts`, `question_attempts`, `teach_back_attempts` | **REPAIR**: Multi-format subject-isolated assessment engine with zero repeated questions within an attempt. |
| **Planner, Kaizen, Shuhari, Kanban, Games** | `MyLearningPage.tsx`, `RevisionPage.tsx`, `GamesPage.tsx`, `game_engine.py` | SM-2 revision, 7-day plan, 28 games, XP/coins/badges. | **Misleading / Minor mismatch**: Kanban uses `needs_revision` instead of `practising` label; Games default to Biology; duplicate XP/negative coin guards need explicit unit tests. | `study_plan_tasks`, `learning_reflections`, `game_sessions`, `gamification_wallets` | **REPAIR**: Align Kanban (`To Learn`, `Learning`, `Practising`, `Mastered`), make game challenges subject-selectable, enforce wallet/XP invariants. |
| **Accessibility & Offline PWA** | `AccessibilityPage.tsx`, `OfflinePage.tsx`, `sw.js`, `offlineDb.ts` | Light/Dark/HC, font scale, line height, reduced motion, IndexedDB sync. | **Needs validation**: Verify TTS does not silently speak English for Telugu when Telugu voice unavailable; verify conflict policy & offline capability banner. | `accessibility_preferences`, `sync_events` | **REPAIR**: Honest language-specific TTS voice check + text fallback; explicit offline conflict policy. |
| **Teacher Space & Executive Report** | `TeacherPage.tsx`, `AnalyticsPage.tsx`, `teachers_admin.py` | Consent toggle, teacher student view, Recharts analytics. | **Incomplete**: `AnalyticsPage` lacks misconception-resolved count, revision activity, and accessible CSV/JSON Executive Report export. | `teacher_consents`, `content_reviews`, `audit_logs` | **REPAIR**: Upgrade `AnalyticsPage` into full Executive Learning Report with export + verify direct API IDOR/consent tests. |

---

## 3. Consolidated Navigation Plan (Section 25)
- **Public (Logged Out)**: `/` (Landing Page), `/auth` (Sign In / Register).
- **Authenticated Workspace**:
  - `/dashboard` (Overview / Command Centre — also aliased cleanly when signed in)
  - `/my-learning` (Curriculum Explorer, Kanban, Hansei, Shuhari)
  - `/tutor` (Full-Page AI Tutor + Persisted Sessions; paired with global floating AI Chatbot Agent)
  - `/library` (Document Intelligence + Transformation & Visual Studio)
  - `/practice` (Multi-Format Assessments, Mistake Detective, Teach-Back AI)
  - `/games` (28-Game Engine + Puzzle Generator)
  - `/intelligence` (Knowledge Graph + Mastery Breakdown + Misconception Map)
  - `/revision` (SM-2 Spaced Repetition + 7-Day Smart Study Planner)
  - `/analytics` (Executive Learning Report + Exports)
  - `/offline` (PWA Downloads + Offline Quizzes + Sync Queue)
  - `/accessibility` (WCAG 2.2 AA Controls + Speech Check)
  - `/teacher` (Consent-Gated Mentor Space & Assignments)
  - `/settings` (Profile, Curriculum Stream, AI Provider Status, Account Deletion)
  - **Removed/Consolidated**: No duplicate or non-educational placeholder pages exist; every route serves a verified educational workflow.
