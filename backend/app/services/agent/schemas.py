"""Typed schemas for the LearnEase AI Learning Agent, Tool Registry, Memory, and Voice interfaces."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field

from app.schemas.common import AiMode, EvidenceStatus, LanguageCode, TeachingMode
from app.schemas.learning import CitationOut


AgentIntent = Literal[
    "general_explanation",
    "lesson_request",
    "document_qa",
    "mixed_qa",
    "assessment_request",
    "learning_plan",
    "learning_activity",
    "progress_query",
    "clarification",
]

ProviderOperatingMode = Literal[
    "live_ai",
    "fallback_provider",
    "deterministic_development",
]

MemoryType = Literal[
    "goal",
    "topic_state",
    "misconception",
    "lesson_progress",
    "preference",
    "strength",
    "weakness",
]

TeachingLevelLabel = Literal[
    "start_from_zero",
    "beginner",
    "intermediate",
    "advanced",
    "expert",
]


class ToolCallRecord(BaseModel):
    tool_name: str
    status: Literal["success", "error", "skipped"]
    duration_ms: float = 0.0
    summary: str = ""


class StructuredLesson(BaseModel):
    topic: str
    subject: str
    teaching_level: TeachingLevelLabel
    difficulty_reason: str
    learning_objective: str
    introduction: str
    prerequisites: List[str] = []
    concept_explanation: str
    analogy: str
    step_by_step: List[str] = []
    worked_examples: List[str] = []
    visual_representation: Optional[str] = None
    guided_practice: Optional[str] = None
    independent_practice: Optional[str] = None
    knowledge_check_question: Optional[str] = None
    summary: str
    next_recommended_lesson: str


class InlinePracticeQuestion(BaseModel):
    question_id: str
    subject: str
    topic: str
    difficulty: int
    question_type: str
    question_text: str
    options: List[str] = []
    expected_answer: str
    hint: str = ""
    explanation: str = ""


class AgentActionSuggestion(BaseModel):
    label: str
    action_type: Literal["simplify", "translate", "example", "visual", "test_me", "save_lesson", "add_revision", "clarify"]
    prompt: Optional[str] = None


class AgentChatRequest(BaseModel):
    session_id: Optional[int] = None
    document_id: Optional[int] = None
    subject: Optional[str] = None
    topic: Optional[str] = None
    chapter: Optional[str] = None
    question: str = Field(min_length=1, max_length=3000)
    language: Optional[LanguageCode] = None
    teaching_mode: Optional[TeachingMode] = None
    action_hint: Optional[str] = None  # simpler | example | visual | translate | test_me | lesson | summarize | flashcards | mind_map | plan
    save_as_resource: bool = False


class AgentChatResponse(BaseModel):
    session_id: int
    message_id: int
    intent: AgentIntent
    subject: str
    topic: str
    answer: str
    language: LanguageCode
    teaching_mode: TeachingMode
    teaching_level: TeachingLevelLabel
    difficulty_reason: str
    ai_mode: AiMode
    provider_mode: ProviderOperatingMode
    provider_name: str
    provider_model: str
    provider_note: Optional[str] = None
    evidence_status: EvidenceStatus
    grounding_source: Literal["uploaded_document", "general_knowledge", "mixed", "learner_records", "clarification"]
    abstained: bool = False
    clarification_needed: bool = False
    citations: List[CitationOut] = []
    tools_used: List[ToolCallRecord] = []
    structured_lesson: Optional[StructuredLesson] = None
    practice_questions: List[InlinePracticeQuestion] = []
    flashcards: List[Dict[str, str]] = []
    mind_map: Optional[Dict[str, Any]] = None
    learning_plan: List[Dict[str, Any]] = []
    topic_progress: Optional[Dict[str, Any]] = None
    verification: Optional[Dict[str, Any]] = None
    follow_up_question: Optional[str] = None
    suggestions: List[AgentActionSuggestion] = []
    resume_prompt: Optional[str] = None


class MemoryItemOut(BaseModel):
    id: int
    memory_type: str
    subject: Optional[str] = None
    topic: Optional[str] = None
    memory_key: str
    memory_value: str
    confidence: float
    source_ref: Optional[str] = None
    updated_at: datetime


class MemoryCreateRequest(BaseModel):
    memory_type: MemoryType = "goal"
    subject: Optional[str] = Field(default=None, max_length=120)
    topic: Optional[str] = Field(default=None, max_length=150)
    memory_key: str = Field(min_length=2, max_length=180)
    memory_value: str = Field(min_length=1, max_length=2000)
    confidence: float = Field(default=0.8, ge=0.0, le=1.0)


class MemoryUpdateRequest(BaseModel):
    memory_value: str = Field(min_length=1, max_length=2000)
    confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)


class ToolExecuteRequest(BaseModel):
    tool_name: str = Field(min_length=2, max_length=80)
    arguments: Dict[str, Any] = Field(default_factory=dict)


class SaveAgentLessonRequest(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    subject: str = Field(default="General", max_length=120)
    topic: str = Field(default="General", max_length=150)
    content: Dict[str, Any]
    language: LanguageCode = "en"
    document_id: Optional[int] = None
    resource_type: str = Field(default="lesson", max_length=50)
    ai_mode: AiMode = "deterministic_fallback"


class AddRevisionRequest(BaseModel):
    subject: str = Field(default="General", max_length=120)
    topic: str = Field(min_length=2, max_length=150)
    reason: str = Field(default="Added from LearnEase AI Tutor", max_length=300)
