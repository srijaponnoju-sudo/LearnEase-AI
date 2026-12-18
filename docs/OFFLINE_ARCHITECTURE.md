# Offline-First PWA Architecture

## Local Storage & Caching Layers
1. **Service Worker (`frontend/public/sw.js`)**: Caches core application shell assets for offline boot; never fabricates `/api/` server responses.
2. **IndexedDB (`frontend/src/lib/offlineDb.ts`)**:
   - `packs`: Downloaded textbook chapters, page texts, and offline MCQ quiz banks (`GET /api/v1/offline/packs`).
   - `flashcards`: Saved flashcards for offline review.
   - `syncQueue`: Queues offline quiz completions, offline lesson completions, flashcard reviews, and offline game results with unique `client_event_id` keys.
3. **Idempotent Sync (`POST /api/v1/offline/sync`)**:
   - Backend enforces `(user_id, client_event_id)` uniqueness in `sync_events`, `assessment_attempts`, `game_sessions`, and `xp_transactions`.
   - Replaying queued events never double-awards XP or creates duplicate records.
4. **Honest Scope**: Live Gemini/Groq generation requires internet connectivity; offline mode serves downloaded lessons, deterministic quizzes, flashcards, and offline-ready games.
