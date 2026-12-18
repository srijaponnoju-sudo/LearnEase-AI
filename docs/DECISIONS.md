# LearnEase AI — Architecture & Engineering Decisions (ADRs)

This file is the durable repository log of architectural and product decisions.

## ADR-001: Single Monorepo inside `Desktop/LearnEase-AI`
- **Decision**: House frontend, backend, database migrations, docs, tests, scripts, and deployment configuration in one unified repository under `Desktop/LearnEase-AI`.
- **Rationale**: Simplifies cross-module contract synchronization, unified Git commits, and single-command local orchestration.

## ADR-002: Database Portability via SQLAlchemy 2.0 + Alembic (SQLite Default, PostgreSQL Ready)
- **Decision**: Use SQLAlchemy 2.0 ORM with Alembic migrations configured via `DATABASE_URL`, defaulting to local SQLite (`learnease.db`) with foreign-key enforcement (`PRAGMA foreign_keys=ON`) and strict relational schemas compatible with PostgreSQL / Supabase PostgreSQL.
- **Rationale**: PostgreSQL (`psql`) and Docker are not installed on the target development machine. SQLite enables zero-setup local persistence and deterministic testing while preserving production PostgreSQL migration compatibility.

## ADR-003: Provider-Independent AI & Cross-Lingual Retrieval Architecture
- **Decision**: Separate business logic from LLM vendors via `LLMProvider` (`GeminiProvider`, `GroqProvider`, `DeterministicFallback`) and abstract `VectorStore` (`FaissVectorStore` + `BM25Retriever` hybrid search fused via Reciprocal Rank Fusion).
- **Rationale**: Keeps the system functional and testable without paid API keys (free-first policy), honors rate limits/retries/timeouts, and prevents fabricated live AI claims when operating in deterministic fallback mode.

## ADR-004: Cross-Lingual Retrieval & Untrusted Document Isolation
- **Decision**: Implement cross-lingual query normalization + bilingual/trilingual STEM term expansion (Telugu, Hindi, English) alongside dense/TF-IDF character-ngram hybrid embeddings and BM25. Wrap extracted document chunks in untrusted-data delimiters inside prompts.
- **Rationale**: Supports Telugu/Hindi learners asking questions about English textbooks without overflowing token budgets or allowing prompt injection embedded inside uploaded PDFs.

## ADR-005: OCR Language Pack Reality & Graceful Degradation
- **Decision**: Support Tesseract OCR via explicit path configuration (`C:\Program Files\Tesseract-OCR\tesseract.exe`), inspect available `tessdata` languages at runtime, and warn + surface an editable text-correction view whenever scanned Telugu (`tel`) or Hindi (`hin`) documents are uploaded without those language packs installed locally.
- **Rationale**: Only `eng` and `osd` packs were detected locally; honest warnings prevent silent OCR corruption from corrupting downstream learning content.

## ADR-006: Authentication & Data Ownership
- **Decision**: Use `PyJWT` (access + refresh tokens) with `bcrypt` password hashing, strict role-based access control (`student`, `teacher`, `admin`), per-resource `user_id` ownership verification, and explicit student consent flags before teacher progress visibility.
- **Rationale**: Protects minor/student privacy, avoids `passlib` + `bcrypt>=4.2` compatibility issues on Python 3.10, and ensures zero privilege leakage.

## ADR-007: Modular Game Engine for the 28-Game Catalogue
- **Decision**: Implement shared reusable mechanics engines (`multiple_choice`, `pair_match`, `sequence_order`, `fill_gap`, `puzzle_clue`, `code_trace`, `story_branch`, `timed_recall`) parameterized by curriculum-backed, database-persisted game packs and an AI/deterministic puzzle generator.
- **Rationale**: Delivers all 28 distinct educational games cleanly without duplicating state management, hint/explanation flows, keyboard accessibility, or mastery integration.
