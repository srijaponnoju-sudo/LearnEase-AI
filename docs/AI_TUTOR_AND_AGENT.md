# AI Tutor & Contextual Learning Agent

## Entry Points
- **Full-Page Workspace (`/tutor`)**: Saved conversation list (create, rename, clear messages, delete), subject/document isolation selector, teaching personality & language switchers, citations, copy, feedback (`helpful_feedback`), retry.
- **Floating Contextual Chatbot (`FloatingTutorAgent.tsx`)**: Available across all authenticated screens without obscuring bottom navigation.
- **Contextual Triggers (`triggerContextualTutor`)**:
  - **Ask AI** button on every document inside **My Library**.
  - **Ask About This Question** button on every assessment item inside **Practice Centre**.

## Context & Honesty Guarantees
- Injects learner profile (`education_level`, `reading_complexity`, `preferred_language`, `local_context_preference`), recent session history, and active `MisconceptionRecord` gaps into the prompt context.
- Enforces `<untrusted_source_chunk>` isolation against prompt injection.
- Uses `AIProviderManager` (`GeminiProvider`, `GroqProvider`, labeled `DeterministicFallback`). Never disguises static/deterministic fallback responses as live LLM output.
- Abstains honestly (`abstained = True`, `citations = []`) when retrieval confidence/overlap is insufficient.
