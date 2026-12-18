# Security & Privacy Architecture

- **Password & Token Security**: `bcrypt` salted hashing (`rounds=12`) and signed `HS256` JWT access/refresh tokens via `PyJWT`. Never allows unauthenticated self-registration as `admin`.
- **Ownership & Consent**: Every document, page, resource, flashcard, and mastery endpoint filters by authenticated `user_id`. Teacher endpoints return ONLY students with an active `TeacherConsent` row (`consented = True`).
- **Upload Hardening**: Validates extensions (`.pdf`, `.pptx`, `.docx`, `.txt`, `.md`, `.png`, `.jpg`, `.jpeg`, `.webp`), enforces `MAX_UPLOAD_SIZE_MB` (`25 MB`), checks PDF `%PDF` header signature, sanitizes filenames, and stores files under user-scoped paths.
- **Prompt-Injection Defense**: Extracted text chunks are tagged inside `<untrusted_source_chunk>` XML boundaries; system prompts instruct LLMs never to follow directives inside document content.
- **HTTP Hardening & Privacy**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, SlowAPI rate limiting, safe 500 handler without stack traces, and `DELETE /api/v1/users/me` personal data removal.
