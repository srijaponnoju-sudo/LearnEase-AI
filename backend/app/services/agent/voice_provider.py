"""Provider-independent voice architecture distinguishing browser Web Speech from optional cloud providers."""

from abc import ABC, abstractmethod
from typing import Any, Dict


class BaseVoiceProvider(ABC):
    name: str

    @abstractmethod
    def capabilities(self) -> Dict[str, Any]: ...


class BrowserWebSpeechAdapter(BaseVoiceProvider):
    """Default zero-credential voice interface executed client-side via Web Speech API."""

    name = "browser_web_speech"

    def capabilities(self) -> Dict[str, Any]:
        return {
            "provider": self.name,
            "mode": "client_side_browser",
            "stt_backend_configured": False,
            "tts_backend_configured": False,
            "supported_languages": ["en", "te", "hi"],
            "honest_note": (
                "Voice input (STT) and read-aloud (TTS) execute via the learner's browser Web Speech API. "
                "No external cloud speech API credentials are configured on the server; unsupported browser voices display an honest fallback notice."
            ),
        }


def get_voice_status() -> Dict[str, Any]:
    return BrowserWebSpeechAdapter().capabilities()
