# Database Design

LearnEase AI uses **SQLAlchemy 2.0** with **Alembic** migrations (`backend/alembic/versions/96dce80917c3_initial_schema.py`), compatible with SQLite (`learnease.db`) locally and PostgreSQL/Supabase via `DATABASE_URL`.

## Core Tables & Relationships
- **Identity & Preferences**: `users` (role, soft-delete flags), `learner_profiles` (1:1 user, language, reading level, local context), `accessibility_preferences` (1:1 user).
- **Document Intelligence**: `documents` (`owner_id` FK, `ocr_used`, `extraction_confidence`, `trust_status`), `document_pages` (unique `(document_id, page_number)`), `document_chunks` (indexed `(document_id, page_number)`).
- **Tutor & Library**: `learning_sessions`, `chat_messages` (`ai_mode`, `abstained`, `evidence_status`), `source_citations` (FK to `document_chunks`), `generated_resources`, `flashcards` (SM-2 fields).
- **Adaptive Learning & Evaluation**: `topic_mastery` (unique `(user_id, subject, topic)`), `assessment_attempts` (unique `client_event_id`), `question_attempts`, `misconception_records`, `teach_back_attempts`, `study_plan_tasks`, `learning_reflections`.
- **Gamification & Sync**: `gamification_wallets`, `xp_transactions` (unique `client_event_id`), `badge_awards` (unique `(user_id, badge_code)`), `daily_missions`, `game_sessions` (unique `client_event_id`), `sync_events` (unique `(user_id, client_event_id)`).
- **Teacher, Moderation & Audit**: `teacher_consents` (unique `(student_id, teacher_id)`), `assignments`, `assignment_submissions`, `content_reviews`, `audit_logs`.
