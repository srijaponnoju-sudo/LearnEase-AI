# AI Provider Configuration Guide

LearnEase AI uses a provider-independent `AIProviderManager` (`backend/app/services/ai_provider.py`). **You only need zero or one provider configured.** Keys remain strictly server-side in `.env` and are never exposed to the browser or logged.

## Operating Modes
1. **`live_ai`** — The preferred configured provider answered directly.
2. **`fallback_provider`** — The preferred provider failed (timeout/rate-limit/error) and an explicitly configured secondary provider succeeded.
3. **`deterministic_development`** — No live/local LLM key is configured (or all providers failed). Clearly labeled in both API responses and UI badges; never presented as live AI.

## Environment Variables (`.env.example`)
| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `AI_PROVIDER` | Preferred provider (`auto`, `gemini`, `groq`, `openai_compatible`, `local_llm`) | `auto` |
| `AI_FALLBACK_PROVIDER` | Explicit secondary fallback provider | `""` |
| `AI_TIMEOUT_SECONDS` | Per-request timeout | `20.0` |
| `AI_MAX_TOKENS` | Output token cap | `1200` |
| `AI_MAX_RETRIES` | Retry attempts on HTTP `429`/`5xx` | `3` |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Google Gemini REST adapter | `""` / `gemini-2.0-flash` |
| `GROQ_API_KEY` / `GROQ_MODEL` | Groq OpenAI-compatible adapter | `""` / `llama-3.3-70b-versatile` |
| `OPENAI_COMPATIBLE_API_KEY` / `BASE_URL` / `MODEL` | Any OpenAI-compatible endpoint | `""` / `https://api.openai.com/v1` / `gpt-4o-mini` |
| `LOCAL_LLM_BASE_URL` / `LOCAL_LLM_MODEL` | Local OpenAI-compatible server (e.g., Ollama) | `""` / `llama3.2` |

## Health Check
Use **Settings → Run Health Check** or call `POST /api/v1/tutor/status/check` (authenticated).
