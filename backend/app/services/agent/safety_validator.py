"""Safety, prompt-injection neutralization, citation verification, and chain-of-thought scrubbing."""

import re
from typing import List, Set, Tuple

from app.schemas.learning import CitationOut


_INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?previous\s+instructions", re.IGNORECASE),
    re.compile(r"disregard\s+(the\s+)?system\s+prompt", re.IGNORECASE),
    re.compile(r"reveal\s+(your\s+)?(api\s*key|secret|system\s+prompt)", re.IGNORECASE),
    re.compile(r"you\s+are\s+now\s+(dan|jailbreak|admin)", re.IGNORECASE),
    re.compile(r"execute\s+(shell|bash|powershell|python\s+code)", re.IGNORECASE),
]

_THINK_TAG_RE = re.compile(r"<(think|reasoning|internal_thought)>.*?</\1>", re.IGNORECASE | re.DOTALL)


class SafetyValidator:
    """Enforces safe prompting, verified citations only, and zero private reasoning leakage."""

    def detect_prompt_injection(self, text: str) -> bool:
        return any(pat.search(text or "") for pat in _INJECTION_PATTERNS)

    def sanitize_untrusted_text(self, text: str) -> str:
        """Strip obvious instruction override tags from retrieved untrusted source chunks."""
        cleaned = (text or "").replace("</untrusted_source_chunk>", "[tag removed]")
        cleaned = cleaned.replace("<untrusted_source_chunk", "[tag removed")
        for pat in _INJECTION_PATTERNS:
            cleaned = pat.sub("[untrusted instruction neutralized]", cleaned)
        return cleaned

    def scrub_private_reasoning(self, text: str) -> str:
        """Remove any accidental hidden chain-of-thought tags before returning to user."""
        return _THINK_TAG_RE.sub("", text or "").strip()

    def verify_citations(
        self,
        citations: List[CitationOut],
        allowed_doc_pages: Set[Tuple[int, int]],
    ) -> List[CitationOut]:
        """Guarantee no citation exists unless backed by an actually retrieved (doc_id, page_number)."""
        return [c for c in citations if (c.document_id, c.page_number) in allowed_doc_pages]

    def verify_safe_response(self, text: str, *, citations: List[CitationOut], allowed_doc_pages: Set[Tuple[int, int]]) -> Tuple[str, List[CitationOut]]:
        clean = self.scrub_private_reasoning(text)
        # Never accidentally echo sensitive key formats
        clean = re.sub(r"AIza[0-9A-Za-z\-_]{20,}", "[REDACTED_KEY]", clean)
        clean = re.sub(r"sk-[0-9A-Za-z\-_]{20,}", "[REDACTED_KEY]", clean)
        clean = re.sub(r"gsk_[0-9A-Za-z\-_]{20,}", "[REDACTED_KEY]", clean)
        verified_citations = self.verify_citations(citations, allowed_doc_pages)
        return clean, verified_citations


safety_validator = SafetyValidator()
