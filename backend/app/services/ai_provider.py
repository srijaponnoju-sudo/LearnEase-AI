"""Provider-independent LLM adapter supporting Gemini, Groq, and labeled deterministic fallback."""

import asyncio
import hashlib
import json
import logging
from dataclasses import dataclass
from typing import Any, Dict, Optional

import httpx

from app.core.config import get_settings


logger = logging.getLogger("learnease.ai_provider")


@dataclass
class LLMResult:
    text: str
    ai_mode: str  # "live" | "deterministic_fallback"
    provider: str
    model: str
    cached: bool = False
    error_note: Optional[str] = None


class AIProviderManager:
    """Manages free-first live LLM providers with retry/backoff, caching, usage stats, and deterministic fallback."""

    def __init__(self) -> None:
        self._cache: Dict[str, LLMResult] = {}
        self._usage_counts: Dict[str, int] = {"gemini": 0, "groq": 0, "deterministic_fallback": 0}
        self._last_error: Optional[str] = None

    def status(self) -> Dict[str, Any]:
        settings = get_settings()
        has_gemini = bool(settings.gemini_api_key.strip())
        has_groq = bool(settings.groq_api_key.strip())
        return {
            "live_available": has_gemini or has_groq,
            "configured_providers": {
                "gemini": has_gemini,
                "groq": has_groq,
            },
            "active_mode": "live" if (has_gemini or has_groq) else "deterministic_fallback",
            "usage_counts": dict(self._usage_counts),
            "last_error": self._last_error,
        }

    async def generate(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        fallback_text: str,
        temperature: float = 0.2,
        use_cache: bool = True,
    ) -> LLMResult:
        settings = get_settings()
        cache_key = hashlib.sha256(f"{system_prompt}\n---\n{user_prompt}".encode("utf-8")).hexdigest()
        if use_cache and cache_key in self._cache:
            cached = self._cache[cache_key]
            return LLMResult(
                text=cached.text,
                ai_mode=cached.ai_mode,
                provider=cached.provider,
                model=cached.model,
                cached=True,
                error_note=cached.error_note,
            )

        providers = self._ordered_providers(settings.ai_provider, settings.gemini_api_key, settings.groq_api_key)
        last_err: Optional[str] = None

        for provider_name in providers:
            try:
                if provider_name == "gemini":
                    text = await self._call_gemini_with_retry(
                        api_key=settings.gemini_api_key.strip(),
                        model=settings.gemini_model,
                        system_prompt=system_prompt,
                        user_prompt=user_prompt,
                        temperature=temperature,
                        timeout=settings.ai_timeout_seconds,
                    )
                    self._usage_counts["gemini"] += 1
                    res = LLMResult(
                        text=text,
                        ai_mode="live",
                        provider="gemini",
                        model=settings.gemini_model,
                    )
                    if use_cache:
                        self._cache[cache_key] = res
                    return res

                if provider_name == "groq":
                    text = await self._call_groq_with_retry(
                        api_key=settings.groq_api_key.strip(),
                        model=settings.groq_model,
                        system_prompt=system_prompt,
                        user_prompt=user_prompt,
                        temperature=temperature,
                        timeout=settings.ai_timeout_seconds,
                    )
                    self._usage_counts["groq"] += 1
                    res = LLMResult(
                        text=text,
                        ai_mode="live",
                        provider="groq",
                        model=settings.groq_model,
                    )
                    if use_cache:
                        self._cache[cache_key] = res
                    return res
            except Exception as exc:  # noqa: BLE001
                last_err = f"{provider_name} error: {type(exc).__name__}"
                self._last_error = last_err
                logger.warning("Provider %s failed (%s); falling back.", provider_name, type(exc).__name__)

        self._usage_counts["deterministic_fallback"] += 1
        return LLMResult(
            text=fallback_text,
            ai_mode="deterministic_fallback",
            provider="deterministic",
            model="local-evidence-synth-v1",
            error_note=last_err or "No live AI API key configured; running in deterministic mode.",
        )

    @staticmethod
    def _ordered_providers(preferred: str, gemini_key: str, groq_key: str) -> list[str]:
        candidates = []
        if preferred == "gemini" and gemini_key.strip():
            candidates.append("gemini")
        elif preferred == "groq" and groq_key.strip():
            candidates.append("groq")
        if gemini_key.strip() and "gemini" not in candidates:
            candidates.append("gemini")
        if groq_key.strip() and "groq" not in candidates:
            candidates.append("groq")
        return candidates

    async def _call_gemini_with_retry(
        self,
        *,
        api_key: str,
        model: str,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        timeout: float,
    ) -> str:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        body = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {"temperature": temperature, "maxOutputTokens": 1200},
        }
        headers = {"x-goog-api-key": api_key, "Content-Type": "application/json"}

        for attempt in range(3):
            async with httpx.AsyncClient(timeout=timeout) as client:
                resp = await client.post(url, headers=headers, json=body)
            if resp.status_code == 429 or resp.status_code >= 500:
                await asyncio.sleep(0.5 * (2**attempt))
                continue
            resp.raise_for_status()
            data = resp.json()
            candidates = data.get("candidates") or []
            if not candidates:
                raise RuntimeError("Empty candidates from Gemini")
            parts = candidates[0].get("content", {}).get("parts", [])
            text = "".join(p.get("text", "") for p in parts).strip()
            if not text:
                raise RuntimeError("Empty text from Gemini")
            return text
        raise RuntimeError("Gemini retry limit exceeded")

    async def _call_groq_with_retry(
        self,
        *,
        api_key: str,
        model: str,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        timeout: float,
    ) -> str:
        url = "https://api.groq.com/openai/v1/chat/completions"
        headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
        body = {
            "model": model,
            "temperature": temperature,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        for attempt in range(3):
            async with httpx.AsyncClient(timeout=timeout) as client:
                resp = await client.post(url, headers=headers, json=body)
            if resp.status_code == 429 or resp.status_code >= 500:
                await asyncio.sleep(0.5 * (2**attempt))
                continue
            resp.raise_for_status()
            data = resp.json()
            choices = data.get("choices") or []
            if not choices:
                raise RuntimeError("Empty choices from Groq")
            text = choices[0].get("message", {}).get("content", "").strip()
            if not text:
                raise RuntimeError("Empty text from Groq")
            return text
        raise RuntimeError("Groq retry limit exceeded")


ai_manager = AIProviderManager()
