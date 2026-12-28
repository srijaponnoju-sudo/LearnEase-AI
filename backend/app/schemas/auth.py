"""Schemas for authentication, users, learner onboarding profiles, and accessibility."""

import re
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.schemas.common import (
    KnowledgeLevel,
    LanguageCode,
    LearnerIdentity,
    LearningPace,
    OnboardingPath,
    ReadingComplexity,
    TeachingMode,
    TeachingPreferenceType,
    UserRole,
)


def validate_strict_password(password: str) -> str:
    """Enforce exactly 8 characters with >=1 upper, >=1 lower, >=1 digit, >=1 symbol."""
    if len(password) != 8:
        raise ValueError("Password must be exactly 8 characters long.")
    if not re.search(r"[A-Z]", password):
        raise ValueError("Password must include at least one uppercase letter.")
    if not re.search(r"[a-z]", password):
        raise ValueError("Password must include at least one lowercase letter.")
    if not re.search(r"\d", password):
        raise ValueError("Password must include at least one number.")
    if not re.search(r"[^A-Za-z0-9]", password):
        raise ValueError("Password must include at least one symbol.")
    return password


class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    password: str
    role: UserRole = "student"
    preferred_language: Optional[LanguageCode] = None

    @field_validator("password")
    @classmethod
    def check_password_policy(cls, v: str) -> str:
        return validate_strict_password(v)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str = Field(pattern=r"^\d{6}$")
    new_password: str

    @field_validator("new_password")
    @classmethod
    def check_new_password_policy(cls, v: str) -> str:
        return validate_strict_password(v)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: "UserSummary"


class UserSummary(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    onboarding_completed: bool = False
    preferred_language: str = "te"
    created_at: datetime


class LearnerProfileOut(BaseModel):
    preferred_name: Optional[str] = None
    preferred_language: LanguageCode
    additional_languages: List[str] = ["en"]
    learner_identity: Optional[str] = None
    education_level_id: Optional[str] = None
    education_level: Optional[str] = None
    board_id: Optional[str] = None
    class_or_year: Optional[str] = None
    stream_id: Optional[str] = None
    selected_subjects: List[str] = []
    subject_goal: str = "General Learning"
    topics_of_interest: List[str] = []
    short_term_goal: Optional[str] = None
    long_term_goal: Optional[str] = None
    existing_knowledge: Optional[str] = None
    reading_complexity: ReadingComplexity = "beginner"
    learning_pace: LearningPace = "moderate"
    knowledge_level: KnowledgeLevel = "beginner"
    teaching_preferences: List[str] = ["simple_explanations"]
    preferred_teaching_mode: TeachingMode = "patient"
    daily_study_minutes: int = 30
    exam_date: Optional[str] = None
    local_context_preference: str = "everyday_life"
    onboarding_path: Optional[str] = None
    onboarding_completed: bool
    diagnostic_skipped: bool = False
    diagnostic_score: Optional[float] = None


class OnboardingUpdateRequest(BaseModel):
    preferred_name: Optional[str] = Field(default=None, max_length=120)
    preferred_language: LanguageCode = "te"
    additional_languages: List[str] = ["en"]
    learner_identity: Optional[LearnerIdentity] = None
    education_level_id: Optional[str] = Field(default=None, max_length=40)
    education_level: Optional[str] = Field(default=None, max_length=80)
    board_id: Optional[str] = Field(default=None, max_length=60)
    class_or_year: Optional[str] = Field(default=None, max_length=40)
    stream_id: Optional[str] = Field(default=None, max_length=60)
    selected_subjects: List[str] = []
    subject_goal: Optional[str] = Field(default=None, max_length=200)
    topics_of_interest: List[str] = []
    short_term_goal: Optional[str] = Field(default=None, max_length=300)
    long_term_goal: Optional[str] = Field(default=None, max_length=300)
    existing_knowledge: Optional[str] = Field(default=None, max_length=2000)
    reading_complexity: ReadingComplexity = "beginner"
    learning_pace: LearningPace = "moderate"
    knowledge_level: KnowledgeLevel = "beginner"
    teaching_preferences: List[TeachingPreferenceType] = []
    preferred_teaching_mode: Optional[TeachingMode] = None
    daily_study_minutes: int = Field(ge=5, le=480, default=30)
    exam_date: Optional[str] = Field(default=None, max_length=20)
    local_context_preference: str = Field(default="everyday_life", max_length=60)
    onboarding_path: Optional[OnboardingPath] = None
    diagnostic_skipped: bool = False
    text_to_speech: bool = False
    larger_fonts: bool = False
    font_scale: int = Field(ge=100, le=150, default=100)
    line_spacing: float = Field(ge=1.3, le=2.2, default=1.6)
    high_contrast: bool = False
    dark_mode: bool = False
    reduced_motion: bool = False
    screen_reader_friendly: bool = True
    captions: bool = True
    simplified_reading_mode: bool = False


class ProfilePreferencesPatchRequest(BaseModel):
    preferred_name: Optional[str] = Field(default=None, max_length=120)
    preferred_language: Optional[LanguageCode] = None
    additional_languages: Optional[List[str]] = None
    learner_identity: Optional[LearnerIdentity] = None
    education_level_id: Optional[str] = Field(default=None, max_length=40)
    education_level: Optional[str] = Field(default=None, max_length=80)
    board_id: Optional[str] = Field(default=None, max_length=60)
    class_or_year: Optional[str] = Field(default=None, max_length=40)
    stream_id: Optional[str] = Field(default=None, max_length=60)
    selected_subjects: Optional[List[str]] = None
    subject_goal: Optional[str] = Field(default=None, max_length=200)
    topics_of_interest: Optional[List[str]] = None
    short_term_goal: Optional[str] = Field(default=None, max_length=300)
    long_term_goal: Optional[str] = Field(default=None, max_length=300)
    existing_knowledge: Optional[str] = Field(default=None, max_length=2000)
    reading_complexity: Optional[ReadingComplexity] = None
    learning_pace: Optional[LearningPace] = None
    knowledge_level: Optional[KnowledgeLevel] = None
    teaching_preferences: Optional[List[TeachingPreferenceType]] = None
    preferred_teaching_mode: Optional[TeachingMode] = None
    daily_study_minutes: Optional[int] = Field(default=None, ge=5, le=480)
    exam_date: Optional[str] = Field(default=None, max_length=20)
    local_context_preference: Optional[str] = Field(default=None, max_length=60)


class AccessibilityOut(BaseModel):
    text_to_speech: bool
    larger_fonts: bool
    font_scale: int
    line_spacing: float
    high_contrast: bool
    dark_mode: bool
    reduced_motion: bool
    screen_reader_friendly: bool
    captions: bool
    simplified_reading_mode: bool


class AccessibilityUpdateRequest(BaseModel):
    text_to_speech: Optional[bool] = None
    larger_fonts: Optional[bool] = None
    font_scale: Optional[int] = Field(default=None, ge=100, le=150)
    line_spacing: Optional[float] = Field(default=None, ge=1.3, le=2.2)
    high_contrast: Optional[bool] = None
    dark_mode: Optional[bool] = None
    reduced_motion: Optional[bool] = None
    screen_reader_friendly: Optional[bool] = None
    captions: Optional[bool] = None
    simplified_reading_mode: Optional[bool] = None
