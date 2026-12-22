# Part 5 — Learning Engine Audit (`PART5_LEARNING_ENGINE_AUDIT.md`)

**Date**: 2026-12-23  
**Baseline Commit**: `b558af7`

---

## 1. Audited Components & Current Status

| Component | File(s) | Status | Findings |
|---|---|---|---|
| **AI Agent Orchestration** | `backend/app/services/agent/learning_agent.py` | **Implemented** | 15-step pipeline with `IntentClassifier`, `LearnerContextManager`, `TeachingPlanner`, `ToolRegistry`/`ToolExecutor`, `SafetyValidator`, `ResponseGenerator`, `LearningMemory`, and `award_xp_and_badges`. |
| **Teaching Planner** | `backend/app/services/agent/teaching_planner.py` | **Implemented** | Separates onboarding `initial_preference_level` from topic-specific `topic_demonstrated_level`; explains difficulty choice via `difficulty_reason`. |
| **Topic Mastery & Confidence** | `backend/app/services/adaptive_service.py` | **Implemented** | Weighted 5-component estimator (`accuracy`, `explanation`, `retention`, `application`, `consistency`) with confidence dampener so mastery never jumps from merely opening a lesson. |
| **Misconception Detection** | `backend/app/services/evaluation_service.py` | **Partially Implemented** | `MISCONCEPTION_RULES` covers 10 STEM topics; generic fallback for unlisted topics lacks domain-specific intermediate reasoning (Math steps, Code trace, Science principle vs definition, Grammar rule). |
| **Curriculum Content** | `backend/app/services/curriculum_catalog.py` | **Partially Implemented** | 9 curated lessons (`Mathematics`, `Physics`, `Chemistry`, `Biology`, `History`, `Geography`, `CS`, `DBMS`, `Primary Math`) and 14 questions; missing structured curated content for `Programming (Java Arrays)`, `English Grammar`, `General Aptitude & Reasoning`, and `Data Science & AI Fundamentals`. |
| **RAG Retrieval & Citations** | `backend/app/services/rag_service.py` | **Implemented** | Hybrid FAISS + BM25 + RRF + cross-lingual lexicon + strict abstention (`24/24` benchmark `1.0` Recall@5, `0.0` hallucination). |
| **Revision Scheduling** | `backend/app/services/adaptive_service.py` | **Implemented** | SM-2-style forgetting predictor (`1–14` days) persisted in `revision_schedules`. |
| **Personalized Roadmap** | `backend/app/services/adaptive_service.py`, `learning.py` | **Partially Implemented** | `generate_smart_study_plan` exists, but lacks a goal/time/level-adjustable roadmap endpoint returning milestones, prerequisites, and checkpoints. |
| **Language Detection & Generation** | `intent_classifier.py`, `response_generator.py` | **Implemented** | Detects `te`, `en`, `hi`, `mixed_te_en`, `mixed_hi_en`; preserves technical keywords and math/code syntax. Needs explicit multilingual scenario regression tests. |

---

## 2. Part 5 Action Plan
1. Expand `curriculum_catalog.py` with structured curated lessons & multi-format questions for Programming (Java Arrays), English Grammar, General Aptitude & Reasoning, and Data Science & AI Fundamentals, plus an honest `get_curriculum_coverage_summary()` API.
2. Upgrade `evaluation_service.py` with domain-specific misconception rules + domain-aware fallback reasoning (math steps, programming logic, science definitions vs principles, grammar rules).
3. Add `POST /api/v1/learning/roadmap` (reusing `adaptive_service.py` without duplicating) for adjustable goal-based learning roadmaps.
4. Add `docs/CURRICULUM_COVERAGE_REPORT.md`, `docs/LEARNER_PILOT_EXECUTION_GUIDE.md`, `docs/LOCAL_RUN_GUIDE.md`, and update `README.md` + `docs/KNOWN_LIMITATIONS.md`.
5. Run full `pytest`, multilingual & misconception regression tests, RAG/Agent/Comprehensive evals, frontend `tsc`/Vitest/build, and Microsoft Edge Playwright E2E.
