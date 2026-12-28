"""Schemas for documents, RAG tutoring, adaptive learning, evaluation, and engagement."""

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field

from app.schemas.common import AiMode, EvidenceStatus, KanbanStatus, LanguageCode, ShuhariStage, TeachingMode


class DocumentOut(BaseModel):
    id: int
    title: str
    subject: str
    education_level_id: Optional[str] = None
    board_id: Optional[str] = None
    stream_id: Optional[str] = None
    source_type: str = "uploaded_student"
    processing_status: str = "indexed"
    filename: str
    file_type: str
    file_size_bytes: int
    language_detected: str
    page_count: int
    is_scanned: bool
    ocr_used: bool
    ocr_quality_warning: Optional[str] = None
    extraction_confidence: float
    trust_status: str
    is_sample_demo: bool
    created_at: datetime


class DocumentPageOut(BaseModel):
    page_number: int
    chapter_title: str
    raw_text: Optional[str] = None
    cleaned_text: str
    language_detected: Optional[str] = None
    extraction_confidence: float
    ocr_applied: bool
    user_corrected: bool


class PageCorrectionRequest(BaseModel):
    corrected_text: str = Field(min_length=1, max_length=50000)


class CitationOut(BaseModel):
    document_id: int
    document_title: str
    chunk_id: int
    page_number: int
    chapter: str
    excerpt: str
    relevance_score: float


class ExplanationBreakdown(BaseModel):
    direct_from_source: List[str]
    added_for_clarity: str
    ai_generated_example: str
    not_found_in_source: str


class TutorAskRequest(BaseModel):
    session_id: Optional[int] = None
    document_id: Optional[int] = None
    subject: Optional[str] = None
    chapter: Optional[str] = None
    topic: Optional[str] = None
    question: str = Field(min_length=2, max_length=2000)
    language: Optional[LanguageCode] = None
    teaching_mode: TeachingMode = "patient"
    action_hint: Optional[str] = None  # explain_again | simpler | example | visual | summarize


class SessionRenameRequest(BaseModel):
    title: str = Field(min_length=1, max_length=180)


class MessageFeedbackRequest(BaseModel):
    helpful: int = Field(ge=-1, le=1)  # 1 helpful, -1 not helpful, 0 neutral


class TutorAnswerResponse(BaseModel):
    session_id: int
    message_id: int
    answer: str
    language: LanguageCode
    teaching_mode: TeachingMode
    ai_mode: AiMode
    evidence_status: EvidenceStatus
    abstained: bool
    citations: List[CitationOut]
    breakdown: ExplanationBreakdown


class TransformRequest(BaseModel):
    document_id: int
    chapter: Optional[str] = None
    resource_type: str = Field(
        pattern="^(summary|simple_explanation|detailed_explanation|important_points|definition|flashcards|mind_map|concept_map|worked_example|formula_sheet|revision_note|glossary|concept_bridge|local_context|practice_questions)$"
    )
    language: Optional[LanguageCode] = None
    topic: Optional[str] = None
    local_context: Optional[str] = None


class GeneratedResourceOut(BaseModel):
    id: int
    document_id: Optional[int]
    chapter: str
    resource_type: str
    language: str
    title: str
    content: Dict[str, Any]
    evidence_status: str
    ai_mode: str
    source_refs: List[Dict[str, Any]]
    saved_to_library: bool
    created_at: datetime


class AssessmentQuestionOut(BaseModel):
    question_id: str
    topic: str
    subject: str
    difficulty: int
    question_type: str
    question_text: str
    options: List[str] = []
    hint: str = ""
    source_page: Optional[int] = None


class AnswerSubmissionItem(BaseModel):
    question_id: str
    topic: str
    question_text: str
    student_answer: str
    expected_answer: str
    question_type: str = "mcq"
    source_page: Optional[int] = None


class AssessmentSubmitRequest(BaseModel):
    assessment_type: str = "practice"
    subject: str = "Science"
    topic: str
    difficulty: int = Field(ge=1, le=5, default=1)
    answers: List[AnswerSubmissionItem] = Field(min_length=1)
    client_event_id: Optional[str] = None


class MistakeAnalysisOut(BaseModel):
    topic: str
    category: str
    evidence: str
    correct_explanation: str
    comparison_points: List[str]
    recommended_intervention: str


class AssessmentSubmitResponse(BaseModel):
    attempt_id: int
    score: float
    max_score: float
    percentage: float
    mastery_estimate: float
    difficulty_next: int
    shuhari_stage: ShuhariStage
    xp_awarded: int
    question_feedback: List[Dict[str, Any]]
    mistakes_detected: List[MistakeAnalysisOut]


class TeachBackRequest(BaseModel):
    topic: str = Field(min_length=2, max_length=150)
    subject: str = "Science"
    language: LanguageCode = "te"
    prompt_question: str
    learner_explanation: str = Field(min_length=5, max_length=5000)
    document_id: Optional[int] = None


class TeachBackResponse(BaseModel):
    attempt_id: int
    topic: str
    language: LanguageCode
    overall_score: float
    rubric_scores: Dict[str, float]
    missing_points: List[str]
    misconceptions: List[str]
    feedback: str
    follow_up_question: str
    ai_mode: AiMode
    disclaimer: str
    xp_awarded: int


class DescriptiveEvalRequest(BaseModel):
    topic: str
    subject: str = "Science"
    question_text: str
    expected_answer: str
    key_concepts: List[str] = []
    student_answer: str = Field(min_length=2, max_length=5000)
    max_marks: float = Field(ge=1.0, le=100.0, default=10.0)
    language: LanguageCode = "en"


class DescriptiveEvalResponse(BaseModel):
    ai_suggested_score: float
    max_marks: float
    partial_credit_ratio: float
    matched_concepts: List[str]
    missing_concepts: List[str]
    explanation: str
    model_answer: str
    revision_recommendation: str
    ai_mode: AiMode
    notice: str


class KanbanUpdateRequest(BaseModel):
    subject: str
    topic: str
    kanban_status: KanbanStatus


class HanseiRequest(BaseModel):
    topic: str
    understood_text: str = ""
    confused_text: str = ""
    difficulty_text: str = ""
    next_action_text: str = ""
    self_explain_text: str = ""


class StudyPlanRequest(BaseModel):
    subject: str = "Science"
    exam_date: Optional[str] = None
    daily_minutes: int = Field(ge=10, le=300, default=30)


class GameSubmitRequest(BaseModel):
    game_id: str
    topic: str
    difficulty: str = "beginner"
    score: int = Field(ge=0, le=1000)
    max_score: int = Field(ge=1, le=1000)
    attempts: int = Field(ge=1, le=100, default=1)
    hints_used: int = Field(ge=0, le=50, default=0)
    completed: bool = True
    source_document_id: Optional[int] = None
    client_event_id: Optional[str] = None


class OfflineSyncBatchRequest(BaseModel):
    events: List[Dict[str, Any]]


class TeacherConsentRequest(BaseModel):
    teacher_id: int
    consented: bool


class AssignmentCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=255)
    subject: str
    topic: str
    instructions: str
    language: LanguageCode = "te"
    due_date: Optional[str] = None


class ContentReportRequest(BaseModel):
    resource_type: str
    resource_id: int
    reason: str = Field(min_length=5, max_length=1000)


class RoadmapRequest(BaseModel):
    target_goal: str = Field(min_length=2, max_length=200)
    target_subject: str = Field(default="Mathematics", min_length=2, max_length=120)
    current_level: str = Field(default="beginner")
    preferred_language: LanguageCode = "en"
    daily_minutes: int = Field(default=30, ge=10, le=240)
    target_weeks: int = Field(default=4, ge=1, le=24)


class CustomCourseCreateRequest(BaseModel):
    stage_id: str = Field(min_length=2, max_length=40)
    board_or_branch: str = Field(default="General", max_length=80)
    subject: str = Field(min_length=2, max_length=120)
    chapter_title: str = Field(min_length=2, max_length=180)
    concept_title: str = Field(min_length=2, max_length=180)
    prerequisites: List[str] = Field(default_factory=list)
    learning_objective: str = Field(default="", max_length=500)
    lesson_content: str = Field(min_length=10, max_length=10000)
    sample_question: Optional[str] = None
    expected_answer: Optional[str] = None


class LeaderboardOptInRequest(BaseModel):
    opt_in: bool
    nickname: Optional[str] = Field(default=None, max_length=60)
