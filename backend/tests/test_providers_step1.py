"""Step 1 provider integration tests: Gemini, Groq, OpenAI-compatible, local Ollama, retries, streaming & optional live test."""

import os
from unittest.mock import patch

import httpx
import pytest

from app.core.config import Settings
from app.services.ai_provider import (
    AIProviderManager,
    GeminiProvider,
    GroqProvider,
    OpenAICompatibleProvider,
)


class _MockResponse:
    def __init__(self, status_code: int, json_body: dict) -> None:
        self.status_code = status_code
        self._json = json_body

    def json(self) -> dict:
        return self._json

    def raise_for_status(self) -> None:
        if self.status_code >= 400:
            req = httpx.Request("POST", "https://mock.local/v1")
            resp = httpx.Response(self.status_code, request=req)
            raise httpx.HTTPStatusError(f"HTTP {self.status_code}", request=req, response=resp)


@pytest.mark.asyncio
async def test_gemini_groq_openai_and_local_http_formats_and_retries():
    calls = []

    class _FakeAsyncClient:
        def __init__(self, *args, **kwargs) -> None:  # noqa: ARG002
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, url: str, headers=None):
            calls.append(("GET", url, headers or {}, None))
            return _MockResponse(200, {"data": [{"id": "llama3.2"}]})

        async def post(self, url: str, headers=None, json=None):
            calls.append(("POST", url, headers or {}, json))
            if "generativelanguage.googleapis.com" in url:
                # First call returns 429 to verify retry backoff, second succeeds
                gem_count = sum(1 for c in calls if "generativelanguage.googleapis.com" in c[1])
                if gem_count == 1:
                    return _MockResponse(429, {})
                return _MockResponse(
                    200,
                    {"candidates": [{"content": {"parts": [{"text": "Gemini step-by-step lesson"}]}}]},
                )
            return _MockResponse(
                200,
                {"choices": [{"message": {"content": "OpenAI-compatible response"}}]},
            )

    with patch("app.services.ai_provider.httpx.AsyncClient", _FakeAsyncClient):
        gem = GeminiProvider(api_key="test-gem-key", model="gemini-2.0-flash")
        gem_out = await gem.generate(
            system_prompt="Teach clearly",
            user_prompt="Explain loops",
            temperature=0.2,
            timeout=5.0,
            max_tokens=800,
            max_retries=2,
        )
        assert gem_out == "Gemini step-by-step lesson"

        groq = GroqProvider(api_key="test-groq-key", model="llama-3.3-70b-versatile")
        groq_out = await groq.generate(
            system_prompt="Teach clearly",
            user_prompt="Explain variables",
            temperature=0.2,
            timeout=5.0,
            max_tokens=800,
            max_retries=2,
        )
        assert groq_out == "OpenAI-compatible response"

        oai = OpenAICompatibleProvider(
            name="openai_compatible",
            api_key="test-oai-key",
            base_url="https://api.openai.com/v1",
            model="gpt-4o-mini",
            require_api_key=True,
        )
        oai_out = await oai.generate(
            system_prompt="Teach clearly",
            user_prompt="Explain arrays",
            temperature=0.2,
            timeout=5.0,
            max_tokens=800,
            max_retries=1,
        )
        assert oai_out == "OpenAI-compatible response"

        ollama = OpenAICompatibleProvider(
            name="local_llm",
            api_key="",
            base_url="http://127.0.0.1:11434/v1",
            model="llama3.2",
            require_api_key=False,
        )
        assert ollama.is_configured() is True
        health = await ollama.check_health(timeout=2.0)
        assert health["healthy"] is True

    # Verify auth headers & request formatting
    gem_req = [c for c in calls if "generativelanguage.googleapis.com" in c[1]][-1]
    assert gem_req[2]["x-goog-api-key"] == "test-gem-key"
    assert gem_req[3]["generationConfig"]["maxOutputTokens"] == 800

    groq_req = [c for c in calls if "api.groq.com" in c[1]][0]
    assert groq_req[2]["Authorization"] == "Bearer test-groq-key"
    assert groq_req[3]["max_tokens"] == 800


@pytest.mark.asyncio
async def test_provider_streaming_and_health_tracking():
    mgr = AIProviderManager()
    cfg = Settings(
        ai_provider="auto",
        gemini_api_key="",
        groq_api_key="",
        openai_compatible_api_key="",
        local_llm_base_url="",
    )
    events = []
    async for ev in mgr.stream_generate(
        system_prompt="s",
        user_prompt="u",
        fallback_text="Streamed educational explanation chunk test",
        settings=cfg,
    ):
        events.append(ev)

    assert any(e["event"] == "delta" for e in events)
    done = events[-1]
    assert done["event"] == "done"
    assert done["provider_mode"] == "deterministic_development"

    health = await mgr.check_health(cfg)
    assert health["last_health_check_at"] is not None
    assert len(health["provider_checks"]) == 4


@pytest.mark.skipif(
    not os.getenv("RUN_LIVE_AI_TESTS"),
    reason="Live provider test is opt-in (set RUN_LIVE_AI_TESTS=1 with a real provider key in .env).",
)
@pytest.mark.asyncio
async def test_optional_live_provider_smoke():
    mgr = AIProviderManager()
    st = mgr.status()
    assert st["live_available"] is True
    res = await mgr.generate(
        system_prompt="Reply in one short sentence.",
        user_prompt="What is 2 + 3?",
        fallback_text="FALLBACK",
        use_cache=False,
    )
    assert res.ai_mode == "live"
    assert "5" in res.text
