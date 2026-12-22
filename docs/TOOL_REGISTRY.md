# Tool Registry (`backend/app/services/agent/tool_registry.py`)

All 32 tools are real executable backend functions exposed via `GET /api/v1/agent/tools` and safely invoked via `POST /api/v1/agent/tools/execute` or internally by `LearningAgent`. Every tool validates inputs with Pydantic, enforces authenticated `user_id` ownership, runs with a 10-second timeout, and prohibits shell, arbitrary Python, or unrestricted filesystem/network access.

| Category | Count | Registered Tools |
| :--- | :---: | :--- |
| **Learning** | 12 | `explain_concept`, `simplify_explanation`, `generate_examples`, `generate_analogy`, `generate_learning_plan`, `generate_lesson`, `generate_summary`, `generate_flashcards`, `generate_mind_map`, `generate_practice_questions`, `generate_quiz`, `generate_revision_plan` |
| **Assessment** | 6 | `assess_learner_knowledge`, `generate_diagnostic_questions`, `evaluate_answer`, `detect_misconception`, `estimate_topic_mastery`, `recommend_next_topic` |
| **Document** | 5 | `search_uploaded_documents`, `retrieve_document_context`, `summarize_document_section`, `extract_key_concepts`, `generate_document_questions` |
| **Progress** | 5 | `get_learning_history`, `get_topic_progress`, `save_learning_progress` *(writes memory)*, `update_topic_mastery` *(writes mastery)*, `recommend_revision` |
| **Accessibility** | 4 | `simplify_reading_level`, `prepare_text_for_speech`, `process_transcribed_question`, `translate_learning_content` |
