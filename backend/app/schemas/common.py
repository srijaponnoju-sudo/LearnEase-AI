"""Shared Pydantic schemas and enumerations."""

from typing import Literal

LanguageCode = Literal["te", "en", "hi"]
UserRole = Literal["student", "teacher", "parent", "admin"]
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
LearnerIdentity = Literal[
    "self_directed",
    "school",
    "intermediate",
    "diploma",
    "undergraduate",
    "postgraduate",
    "working_professional",
    "competitive_exam",
    "other",
]
LearningPace = Literal["relaxed", "moderate", "intensive"]
KnowledgeLevel = Literal[
    "start_from_zero",
    "beginner",
    "intermediate",
    "advanced",
    "assess_my_level",
]
OnboardingPath = Literal["quick_start", "personalised"]
TeachingPreferenceType = Literal[
    "simple_explanations",
    "detailed_explanations",
    "visual_explanations",
    "practical_examples",
    "step_by_step",
    "question_based",
]
