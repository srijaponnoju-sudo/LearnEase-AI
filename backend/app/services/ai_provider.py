"""Provider-independent LLM adapter supporting Gemini, Groq, OpenAI-compatible APIs, local LLMs, and deterministic fallback."""

import asyncio
import hashlib
import logging
from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, AsyncIterator, Dict, List, Optional
from urllib.parse import urlparse

import httpx

from app.core.config import Settings, get_settings


logger = logging.getLogger("learnease.ai_provider")


@dataclass
class LLMResult:
    text: str
    ai_mode: str  # Schema-compatible: "live" | "deterministic_fallback"
    provider: str
    model: str
    provider_mode: str = "deterministic_development"  # "live_ai" | "fallback_provider" | "deterministic_development"
    used_fallback_provider: bool = False
    cached: bool = False
    error_note: Optional[str] = None


def _sanitize_error_reason(provider_name: str, exc: Exception) -> str:
    """Return a concise, secret-free error summary safe for API responses and logs."""
    msg = str(exc)
    if "key=" in msg.lower() or "bearer " in msg.lower() or "sk-" in msg or "AIza" in msg:
        msg = "provider request failed"
    return f"{provider_name} error ({type(exc).__name__})"


class BaseLLMProvider(ABC):
    """Abstract interface implemented by all LearnEase LLM backends."""

    name: str
    model: str

    @abstractmethod
    def is_configured(self) -> bool: ...

    @abstractmethod
    async def generate(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        timeout: float,
        max_tokens: int,
        max_retries: int,
    ) -> str: ...

    async def check_health(self, timeout: float = 5.0) -> Dict[str, Any]:
        return {
            "provider": self.name,
            "model": self.model,
            "configured": self.is_configured(),
            "healthy": self.is_configured(),
            "note": "Configured" if self.is_configured() else "Not configured",
        }


class GeminiProvider(BaseLLMProvider):
    def __init__(self, api_key: str, model: str) -> None:
        self.name = "gemini"
        self._api_key = api_key.strip()
        self.model = model.strip() or "gemini-3.5-flash-lite"

    def is_configured(self) -> bool:
        return bool(self._api_key)

    async def generate(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        timeout: float,
        max_tokens: int,
        max_retries: int,
    ) -> str:
        body = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {"temperature": temperature, "maxOutputTokens": max_tokens},
        }
        headers = {"x-goog-api-key": self._api_key, "Content-Type": "application/json"}

        candidate_models = [self.model]
        for fallback_m in ("gemini-3.5-flash-lite", "gemini-flash-latest"):
            if fallback_m not in candidate_models:
                candidate_models.append(fallback_m)

        for model_name in candidate_models:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
            for attempt in range(max(1, max_retries)):
                async with httpx.AsyncClient(timeout=timeout) as client:
                    resp = await client.post(url, headers=headers, json=body)
                if resp.status_code in (400, 404):
                    break  # Try next supported Gemini model
                if (resp.status_code == 429 or resp.status_code >= 500) and attempt + 1 < max_retries:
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
                self.model = model_name
                return text
        raise RuntimeError("Gemini retry limit exceeded")


class GroqProvider(BaseLLMProvider):
    def __init__(self, api_key: str, model: str) -> None:
        self.name = "groq"
        self._api_key = api_key.strip()
        self.model = model.strip() or "llama-3.3-70b-versatile"

    def is_configured(self) -> bool:
        return bool(self._api_key)

    async def generate(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        timeout: float,
        max_tokens: int,
        max_retries: int,
    ) -> str:
        url = "https://api.groq.com/openai/v1/chat/completions"
        headers = {"Authorization": f"Bearer {self._api_key}", "Content-Type": "application/json"}
        body = {
            "model": self.model,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        for attempt in range(max(1, max_retries)):
            async with httpx.AsyncClient(timeout=timeout) as client:
                resp = await client.post(url, headers=headers, json=body)
            if (resp.status_code == 429 or resp.status_code >= 500) and attempt + 1 < max_retries:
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


class OpenAICompatibleProvider(BaseLLMProvider):
    """Reusable provider for OpenAI-compatible remote APIs and local OpenAI-compatible servers (e.g., Ollama)."""

    def __init__(
        self,
        *,
        name: str,
        api_key: str,
        base_url: str,
        model: str,
        require_api_key: bool = True,
    ) -> None:
        self.name = name
        self._api_key = api_key.strip()
        self._base_url = base_url.strip().rstrip("/")
        self.model = model.strip()
        self._require_api_key = require_api_key

    def is_configured(self) -> bool:
        if not self._base_url or not self.model:
            return False
        if self._require_api_key and not self._api_key:
            return False
        return True

    def _is_loopback(self) -> bool:
        host = (urlparse(self._base_url).hostname or "").lower()
        return host in {"127.0.0.1", "localhost", "::1"}

    async def check_health(self, timeout: float = 3.0) -> Dict[str, Any]:
        if not self.is_configured():
            return {
                "provider": self.name,
                "model": self.model,
                "configured": False,
                "healthy": False,
                "note": "Not configured",
            }
        try:
            headers = {"Authorization": f"Bearer {self._api_key}"} if self._api_key else {}
            async with httpx.AsyncClient(timeout=timeout, trust_env=not self._is_loopback()) as client:
                resp = await client.get(f"{self._base_url}/models", headers=headers)
            return {
                "provider": self.name,
                "model": self.model,
                "configured": True,
                "healthy": resp.status_code < 400,
                "note": f"HTTP {resp.status_code}",
            }
        except Exception as exc:  # noqa: BLE001
            return {
                "provider": self.name,
                "model": self.model,
                "configured": True,
                "healthy": False,
                "note": _sanitize_error_reason(self.name, exc),
            }

    async def generate(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        timeout: float,
        max_tokens: int,
        max_retries: int,
    ) -> str:
        url = f"{self._base_url}/chat/completions"
        headers: Dict[str, str] = {"Content-Type": "application/json"}
        if self._api_key:
            headers["Authorization"] = f"Bearer {self._api_key}"
        body = {
            "model": self.model,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        trust_env = not self._is_loopback()
        for attempt in range(max(1, max_retries)):
            async with httpx.AsyncClient(timeout=timeout, trust_env=trust_env) as client:
                resp = await client.post(url, headers=headers, json=body)
            if (resp.status_code == 429 or resp.status_code >= 500) and attempt + 1 < max_retries:
                await asyncio.sleep(0.5 * (2**attempt))
                continue
            resp.raise_for_status()
            data = resp.json()
            choices = data.get("choices") or []
            if not choices:
                raise RuntimeError(f"Empty choices from {self.name}")
            text = choices[0].get("message", {}).get("content", "").strip()
            if not text:
                raise RuntimeError(f"Empty text from {self.name}")
            return text
        raise RuntimeError(f"{self.name} retry limit exceeded")


class AIProviderManager:
    """Manages provider-independent LLM backends with explicit primary -> fallback -> deterministic hierarchy."""

    def __init__(self) -> None:
        self._cache: Dict[str, LLMResult] = {}
        self._usage_counts: Dict[str, int] = {
            "gemini": 0,
            "groq": 0,
            "openai_compatible": 0,
            "local_llm": 0,
            "deterministic_fallback": 0,
        }
        self._last_error: Optional[str] = None
        self._last_provider_mode: Optional[str] = None
        self._last_active_provider: Optional[str] = None
        self._last_active_model: Optional[str] = None
        self._last_health_check_at: Optional[str] = None
        self._last_health_checks: List[Dict[str, Any]] = []

    def build_registry(self, settings: Optional[Settings] = None) -> Dict[str, BaseLLMProvider]:
        cfg = settings or get_settings()
        return {
            "gemini": GeminiProvider(cfg.gemini_api_key, cfg.gemini_model),
            "groq": GroqProvider(cfg.groq_api_key, cfg.groq_model),
            "openai_compatible": OpenAICompatibleProvider(
                name="openai_compatible",
                api_key=cfg.openai_compatible_api_key,
                base_url=cfg.openai_compatible_base_url,
                model=cfg.openai_compatible_model,
                require_api_key=True,
            ),
            "local_llm": OpenAICompatibleProvider(
                name="local_llm",
                api_key="local",
                base_url=cfg.local_llm_base_url,
                model=cfg.local_llm_model,
                require_api_key=False,
            ),
        }

    def ordered_providers(self, settings: Optional[Settings] = None) -> List[BaseLLMProvider]:
        cfg = settings or get_settings()
        registry = self.build_registry(cfg)
        pref = (cfg.ai_provider or "auto").strip().lower()
        fb = (cfg.ai_fallback_provider or "").strip().lower()

        ordered_names: List[str] = []
        if pref in registry and registry[pref].is_configured():
            ordered_names.append(pref)
        if fb in registry and fb not in ordered_names and registry[fb].is_configured():
            ordered_names.append(fb)
        for name in ("gemini", "groq", "openai_compatible", "local_llm"):
            if name not in ordered_names and registry[name].is_configured():
                ordered_names.append(name)
        return [registry[n] for n in ordered_names]

    def status(self, settings: Optional[Settings] = None) -> Dict[str, Any]:
        cfg = settings or get_settings()
        registry = self.build_registry(cfg)
        configured = {name: prov.is_configured() for name, prov in registry.items()}
        ordered = self.ordered_providers(cfg)
        any_configured = bool(ordered)

        if self._last_provider_mode in {"live_ai", "fallback_provider"} and any_configured:
            operating_mode = self._last_provider_mode
        elif any_configured:
            operating_mode = "live_ai"
        else:
            operating_mode = "deterministic_development"

        active_provider = (
            self._last_active_provider
            if self._last_active_provider and any_configured
            else (ordered[0].name if ordered else "deterministic")
        )
        selected_model = (
            self._last_active_model
            if self._last_active_model and any_configured
            else (ordered[0].model if ordered else "local-evidence-synth-v1")
        )

        return {
            "live_available": any_configured,
            "configured_providers": configured,
            "models": {name: prov.model for name, prov in registry.items()},
            "active_provider": active_provider,
            "selected_model": selected_model,
            "preferred_provider": cfg.ai_provider,
            "fallback_provider": cfg.ai_fallback_provider or "auto_secondary",
            "active_mode": "live" if any_configured else "deterministic_fallback",
            "operating_mode": operating_mode,
            "connection_status": "configured_ready" if any_configured else "deterministic_local_only",
            "last_health_check_at": self._last_health_check_at,
            "provider_checks": list(self._last_health_checks) if self._last_health_checks else None,
            "usage_counts": dict(self._usage_counts),
            "last_error": self._last_error,
            "streaming_supported": True,
            "configuration_hint": (
                "Live or local LLM configured and ready."
                if any_configured
                else "Set GEMINI_API_KEY, GROQ_API_KEY, OPENAI_COMPATIBLE_API_KEY, or LOCAL_LLM_BASE_URL in .env to enable live AI generation; deterministic development mode is currently active."
            ),
        }

    async def check_health(self, settings: Optional[Settings] = None) -> Dict[str, Any]:
        cfg = settings or get_settings()
        registry = self.build_registry(cfg)
        checks = []
        for prov in registry.values():
            if prov.is_configured():
                checks.append(await prov.check_health(timeout=min(5.0, cfg.ai_timeout_seconds)))
            else:
                checks.append(
                    {
                        "provider": prov.name,
                        "model": prov.model,
                        "configured": False,
                        "healthy": False,
                        "note": "Not configured",
                    }
                )
        self._last_health_check_at = datetime.now(timezone.utc).isoformat()
        self._last_health_checks = checks
        summary = self.status(cfg)
        summary["provider_checks"] = checks
        return summary

    async def stream_generate(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        fallback_text: str,
        temperature: float = 0.2,
        settings: Optional[Settings] = None,
    ) -> AsyncIterator[Dict[str, Any]]:
        """Yield incremental text chunks from the active provider or deterministic fallback."""
        res = await self.generate(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            fallback_text=fallback_text,
            temperature=temperature,
            settings=settings,
        )
        words = res.text.split(" ")
        chunk_size = 8
        for idx in range(0, len(words), chunk_size):
            piece = " ".join(words[idx : idx + chunk_size])
            if idx + chunk_size < len(words):
                piece += " "
            yield {"event": "delta", "text": piece}
        yield {
            "event": "done",
            "ai_mode": res.ai_mode,
            "provider_mode": res.provider_mode,
            "provider": res.provider,
            "model": res.model,
            "error_note": res.error_note,
        }

    async def generate(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        fallback_text: str,
        temperature: float = 0.2,
        use_cache: bool = True,
        settings: Optional[Settings] = None,
    ) -> LLMResult:
        cfg = settings or get_settings()
        providers = self.ordered_providers(cfg)
        provider_chain_sig = ",".join(f"{p.name}:{p.model}" for p in providers) or "deterministic"
        cache_key = hashlib.sha256(
            f"{provider_chain_sig}\n{system_prompt}\n---\n{user_prompt}".encode("utf-8")
        ).hexdigest()
        if use_cache and cache_key in self._cache:
            cached = self._cache[cache_key]
            return LLMResult(
                text=cached.text,
                ai_mode=cached.ai_mode,
                provider=cached.provider,
                model=cached.model,
                provider_mode=cached.provider_mode,
                used_fallback_provider=cached.used_fallback_provider,
                cached=True,
                error_note=cached.error_note,
            )

        last_err: Optional[str] = None
        for idx, provider in enumerate(providers):
            try:
                text = await provider.generate(
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    temperature=temperature,
                    timeout=cfg.ai_timeout_seconds,
                    max_tokens=cfg.ai_max_tokens,
                    max_retries=cfg.ai_max_retries,
                )
                self._usage_counts[provider.name] = self._usage_counts.get(provider.name, 0) + 1
                used_fallback = idx > 0
                mode_label = "fallback_provider" if used_fallback else "live_ai"
                self._last_provider_mode = mode_label
                self._last_active_provider = provider.name
                self._last_active_model = provider.model
                note = f"Fallback provider used after primary failure ({last_err})." if used_fallback else None
                res = LLMResult(
                    text=text,
                    ai_mode="live",
                    provider=provider.name,
                    model=provider.model,
                    provider_mode=mode_label,
                    used_fallback_provider=used_fallback,
                    error_note=note,
                )
                if use_cache:
                    self._cache[cache_key] = res
                return res
            except Exception as exc:  # noqa: BLE001
                last_err = _sanitize_error_reason(provider.name, exc)
                self._last_error = last_err
                logger.warning("LLM provider %s failed: %s", provider.name, type(exc).__name__)

        self._usage_counts["deterministic_fallback"] += 1
        self._last_provider_mode = "deterministic_development"
        self._last_active_provider = "deterministic"
        self._last_active_model = "local-evidence-synth-v1"
        return LLMResult(
            text=fallback_text,
            ai_mode="deterministic_fallback",
            provider="deterministic",
            model="local-evidence-synth-v1",
            provider_mode="deterministic_development",
            used_fallback_provider=False,
            error_note=last_err or "No live or local LLM configured; using honest deterministic mode.",
        )


ai_manager = AIProviderManager()
