"""Shared Pydantic schemas and enumerations."""

from typing import Literal

LanguageCode = Literal["te", "en", "hi"]
UserRole = Literal["student", "teacher", "admin"]
TeachingMode = Literal["patient", "visual", "exam_coach", "socratic", "practical"]
EvidenceStatus = Literal[
    "source_verified",
    "evidence_available",
    "partially_supported",
    "ai_generated_example",
    "awaiting_review",
    "human_reviewed",
]
AiMode = Literal["live", "deterministic_fallback"]
ReadingComplexity = Literal["beginner", "intermediate", "advanced"]
KanbanStatus = Literal["to_learn", "learning", "practising", "needs_revision", "mastered"]
ShuhariStage = Literal["shu", "ha", "ri"]
