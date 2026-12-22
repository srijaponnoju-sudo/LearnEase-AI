# Production Security Audit (`test_security_step4.py`)

## Verified Controls
1. **Authentication & RBAC**: JWT access/refresh tokens, `bcrypt` password hashing, self-registration blocked from `admin` role escalation (`test_auth_rbac.py`), teacher consent gating & revocation enforced at API level.
2. **Cross-User Isolation (`test_security_step4.py`)**: Verified User B cannot read, modify, retry, or delete User A's uploaded documents, chat sessions (`session_id` cross-access creates a separate session instead of exposing User A's messages), saved lessons, persistent learning memory (`/agent/memory`), topic mastery (`/mastery`), revision tasks (`/revision/due`, `/study-plan/{id}/complete`), or agent logs (`/agent/logs`).
3. **Prompt Injection & Untrusted Data Defense**: Retrieved chunks are wrapped in `<untrusted_source_chunk>` tags and sanitized by `SafetyValidator.sanitize_untrusted_text()`. Secret key patterns (`AIza...`, `sk-...`, `gsk_...`) and `<think>` tags are scrubbed before output.
4. **Tool Execution Security (`tool_registry.py`)**: Allowlist-only registry (32 typed tools), Pydantic input validation (`422` on invalid schema, `400` on unapproved tools), 10s execution timeout, zero shell/arbitrary Python execution.
5. **File Upload Validation**: Server-side extension allowlist, 25 MB size limit, empty-file rejection, and `%PDF` magic-byte validation (`test_documents_rag.py`).
6. **Dependency Audit (`npm --prefix frontend audit --omit=dev`)**: Upgraded `react-router-dom` to `^7.18.8`, reducing **production runtime npm vulnerabilities to `0`**. Remaining `8` dev/test advisories (`vitest`, `vite`, `esbuild`, `jsdom`, `parse5`, `tinypool`) are documented in `docs/KNOWN_LIMITATIONS.md`.
7. **Secret & Log Hygiene**: `.env` excluded by `.gitignore`; `ai_provider.py` sanitizes upstream error strings (`_sanitize_error_reason`) so keys never enter logs or API responses.
