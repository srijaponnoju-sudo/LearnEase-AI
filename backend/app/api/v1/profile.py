"""Learner profile, onboarding, and accessibility preference endpoints."""

import json

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.models import AccessibilityPreference, LearnerProfile, User
from app.schemas.auth import (
    AccessibilityOut,
    AccessibilityUpdateRequest,
    LearnerProfileOut,
    OnboardingUpdateRequest,
    ProfilePreferencesPatchRequest,
)
from app.services.auth_service import save_onboarding, update_accessibility, update_profile_preferences


router = APIRouter(tags=["profile-accessibility"])


def _safe_json_list(raw: str | None, fallback: list[str]) -> list[str]:
    if not raw:
        return fallback
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, list) else fallback
    except ValueError:
        return fallback


def _profile_to_out(profile: LearnerProfile, user: User) -> LearnerProfileOut:
    return LearnerProfileOut(
        preferred_name=profile.preferred_name or user.full_name,
        preferred_language=profile.preferred_language,  # type: ignore[arg-type]
        additional_languages=_safe_json_list(profile.additional_languages_json, ["en"]),
        learner_identity=profile.learner_identity,
        education_level_id=profile.education_level_id,
        education_level=profile.education_level,
        board_id=profile.board_id,
        class_or_year=profile.class_or_year,
        stream_id=profile.stream_id,
        selected_subjects=_safe_json_list(profile.selected_subjects_json, []),
        subject_goal=profile.subject_goal or "General Learning",
        topics_of_interest=_safe_json_list(profile.topics_of_interest_json, []),
        short_term_goal=profile.short_term_goal,
        long_term_goal=profile.long_term_goal,
        existing_knowledge=profile.existing_knowledge,
        reading_complexity=profile.reading_complexity,  # type: ignore[arg-type]
        learning_pace=(profile.learning_pace or "moderate"),  # type: ignore[arg-type]
        knowledge_level=(profile.knowledge_level or "beginner"),  # type: ignore[arg-type]
        teaching_preferences=_safe_json_list(profile.teaching_preferences_json, ["simple_explanations"]),
        preferred_teaching_mode=(profile.preferred_teaching_mode or "patient"),  # type: ignore[arg-type]
        daily_study_minutes=profile.daily_study_minutes,
        exam_date=profile.exam_date,
        local_context_preference=profile.local_context_preference,
        onboarding_path=profile.onboarding_path,
        onboarding_completed=profile.onboarding_completed,
        diagnostic_skipped=bool(profile.diagnostic_skipped),
        diagnostic_score=profile.diagnostic_score,
    )


@router.get("/profile", response_model=LearnerProfileOut)
def get_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> LearnerProfileOut:
    profile = db.scalar(select(LearnerProfile).where(LearnerProfile.user_id == current_user.id))
    if profile is None:
        profile = LearnerProfile(user_id=current_user.id, education_level_id=None, education_level=None)
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return _profile_to_out(profile, current_user)


@router.put("/profile/onboarding", response_model=LearnerProfileOut)
def complete_onboarding(
    payload: OnboardingUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LearnerProfileOut:
    profile, _ = save_onboarding(db, current_user, payload)
    return _profile_to_out(profile, current_user)


@router.patch("/profile/preferences", response_model=LearnerProfileOut)
def patch_profile_preferences(
    payload: ProfilePreferencesPatchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LearnerProfileOut:
    profile = update_profile_preferences(db, current_user, payload)
    return _profile_to_out(profile, current_user)


@router.get("/accessibility", response_model=AccessibilityOut)
def get_accessibility(
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> AccessibilityOut:
    a11y = db.scalar(select(AccessibilityPreference).where(AccessibilityPreference.user_id == current_user.id))
    if a11y is None:
        a11y = AccessibilityPreference(user_id=current_user.id)
        db.add(a11y)
        db.commit()
        db.refresh(a11y)
    return AccessibilityOut(
        text_to_speech=a11y.text_to_speech,
        larger_fonts=a11y.larger_fonts,
        font_scale=a11y.font_scale,
        line_spacing=a11y.line_spacing,
        high_contrast=a11y.high_contrast,
        dark_mode=a11y.dark_mode,
        reduced_motion=a11y.reduced_motion,
        screen_reader_friendly=a11y.screen_reader_friendly,
        captions=a11y.captions,
        simplified_reading_mode=a11y.simplified_reading_mode,
    )


@router.patch("/accessibility", response_model=AccessibilityOut)
def patch_accessibility(
    payload: AccessibilityUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AccessibilityOut:
    a11y = update_accessibility(db, current_user, payload)
    return AccessibilityOut(
        text_to_speech=a11y.text_to_speech,
        larger_fonts=a11y.larger_fonts,
        font_scale=a11y.font_scale,
        line_spacing=a11y.line_spacing,
        high_contrast=a11y.high_contrast,
        dark_mode=a11y.dark_mode,
        reduced_motion=a11y.reduced_motion,
        screen_reader_friendly=a11y.screen_reader_friendly,
        captions=a11y.captions,
        simplified_reading_mode=a11y.simplified_reading_mode,
    )
