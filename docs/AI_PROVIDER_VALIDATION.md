# AI Provider Validation Report (`backend/app/services/ai_provider.py`)

## Verified Provider Implementations (`test_providers_step1.py`)
| Provider | Request Endpoint & Auth Verified | Retry / Timeout / Token Cap | Automated Verification |
| :--- | :--- | :--- | :--- |
| **GeminiProvider** | `generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` + `x-goog-api-key` + `maxOutputTokens` | 429/5xx exponential backoff, `ai_timeout_seconds`, `ai_max_retries` | Verified via mocked HTTP transport (`test_providers_step1.py`) |
| **GroqProvider** | `https://api.groq.com/openai/v1/chat/completions` + `Authorization: Bearer ...` + `max_tokens` | 429/5xx backoff, timeout | Verified via mocked HTTP transport (`test_providers_step1.py`) |
| **OpenAICompatibleProvider** | `{base_url}/chat/completions` + optional `Bearer` token + `/models` health check | 429/5xx backoff, loopback proxy bypass (`trust_env=False`) | Verified for remote OpenAI-compatible & local Ollama (`test_providers_step1.py`) |
| **Streaming (`stream_generate` + `/agent/chat/stream`)** | Incremental SSE `delta` + `done`/`complete` events | Respects active/fallback/deterministic mode | Verified (`test_providers_step1.py`) |

## Live Credential Disclosure
- Local `.env` currently has **no live LLM API keys configured**, so active local runtime mode is **`deterministic_development`**.
- An explicit opt-in live test (`test_optional_live_provider_smoke`) exists in `backend/tests/test_providers_step1.py` and stays skipped unless `RUN_LIVE_AI_TESTS=1` is set alongside a real key.
