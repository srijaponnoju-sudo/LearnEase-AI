# LearnEase AI Agent Architecture

## 15-Step Execution Flow
1. Receive learner message (`POST /api/v1/agent/chat`).
2. Resolve or create user-isolated `LearningSession`.
3. Run `IntentClassifier` across English, Telugu, Hindi, and mixed scripts (`general_explanation`, `lesson_request`, `document_qa`, `mixed_qa`, `assessment_request`, `learning_plan`, `learning_activity`, `progress_query`, `clarification`).
4. Load `LearnerContext` via `LearnerContextManager` (separating global onboarding preference from topic-specific `TopicMastery` estimates, confidence, active `MisconceptionRecord`s, short-term session turns, and long-term `LearnerMemoryItem`s).
5. Run `TeachingPlanner` to pick topic-specific teaching level (`start_from_zero`..`expert`) with transparent rationale and approved tool sequence.
6. Execute typed, Pydantic-validated, authorized, timeout-guarded backend tools via `ToolExecutor`.
7. When document context is needed, run hybrid FAISS + BM25 + cross-lingual RRF retrieval strictly scoped to `owner_id`. Never force RAG for general questions.
8. Generate response via `ResponseGenerator` backed by `AIProviderManager` (`live_ai` -> `fallback_provider` -> labeled `deterministic_development`).
9. Validate response via `SafetyValidator` (prompt-injection sanitization, `<think>` scrubbing, secret redaction, strict citation verification against retrieved `(doc_id, page_number)` pairs).
10. Persist `ChatMessage` (including structured `metadata_json` for lessons, inline checks, flashcards, mind maps, and plans) and verified `SourceCitation` rows.
11. Selectively update structured `LearnerMemoryItem` (goals & lesson progress — not dumping raw chat turns).
12. Record secret-free `AgentActionLog` row (`intent`, `selected_tools_json`, `provider_mode`, `ai_mode`, `latency_ms`).
13. Return typed `AgentChatResponse` with honest badges, follow-up prompt, and cross-session resume suggestion (only from real persisted records).

## Modules (`backend/app/services/agent/`)
- `schemas.py` — Typed Pydantic request/response and artifact schemas.
- `intent_classifier.py` — Multilingual intent, subject, topic, and clarification classifier.
- `context_manager.py` — Authenticated learner context loader.
- `teaching_planner.py` — Adaptive topic-specific difficulty planner.
- `tool_registry.py` — 32 executable, schema-validated, timeout-guarded backend tools.
- `safety_validator.py` — Prompt-injection defense, secret redaction, reasoning scrubbing, citation verification.
- `memory_service.py` — Persistent structured long-term memory CRUD & honest resume builder.
- `response_generator.py` — Grounded, mixed, and general-knowledge educational response builder.
- `learning_agent.py` — Orchestrator class (`LearningAgent`).
- `voice_provider.py` — Provider-independent speech adapter (`BrowserWebSpeechAdapter`).
