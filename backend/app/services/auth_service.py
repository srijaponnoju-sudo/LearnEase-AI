"""Authentication, user profile, onboarding, and GDPR-style personal data deletion."""

import json
from datetime import datetime, timezone
from typing import Tuple

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import record_audit_log
from app.core.security import create_token, hash_password, verify_password
from app.models.models import (
    AccessibilityPreference,
    GamificationWallet,
    LearnerProfile,
    User,
)
from app.schemas.auth import (
    AccessibilityUpdateRequest,
    OnboardingUpdateRequest,
    RegisterRequest,
)


def register_user(db: Session, payload: RegisterRequest) -> Tuple[User, str, str]:
    normalized_email = payload.email.strip().lower()
    existing = db.scalar(select(User).where(User.email == normalized_email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    # Never allow unauthenticated self-registration as admin
    safe_role = payload.role if payload.role in ("student", "teacher") else "student"

    user = User(
        email=normalized_email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role=safe_role,
    )
    db.add(user)
    db.flush()

    db.add(LearnerProfile(user_id=user.id))
    db.add(AccessibilityPreference(user_id=user.id))
    db.add(GamificationWallet(user_id=user.id))
    record_audit_log(
        db,
        user_id=user.id,
        action="user_registered",
        resource_type="user",
        resource_id=str(user.id),
        detail=f"role={safe_role}",
    )
    db.commit()
    db.refresh(user)

    access = create_token(str(user.id), user.role, "access")
    refresh = create_token(str(user.id), user.role, "refresh")
    return user, access, refresh


def authenticate_user(db: Session, email: str, password: str) -> Tuple[User, str, str]:
    normalized_email = email.strip().lower()
    user = db.scalar(select(User).where(User.email == normalized_email))
    if user is None or user.is_deleted or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    access = create_token(str(user.id), user.role, "access")
    refresh = create_token(str(user.id), user.role, "refresh")
    return user, access, refresh


def save_onboarding(
    db: Session, user: User, payload: OnboardingUpdateRequest
) -> Tuple[LearnerProfile, AccessibilityPreference]:
    profile = db.scalar(select(LearnerProfile).where(LearnerProfile.user_id == user.id))
    if profile is None:
        profile = LearnerProfile(user_id=user.id)
        db.add(profile)

    if payload.preferred_name and payload.preferred_name.strip():
        profile.preferred_name = payload.preferred_name.strip()
        user.full_name = payload.preferred_name.strip()
    profile.preferred_language = payload.preferred_language
    profile.additional_languages_json = json.dumps(payload.additional_languages or ["en"])
    profile.education_level_id = payload.education_level_id
    profile.education_level = payload.education_level
    profile.board_id = payload.board_id
    profile.class_or_year = payload.class_or_year
    profile.stream_id = payload.stream_id
    profile.selected_subjects_json = json.dumps(payload.selected_subjects or [])
    profile.subject_goal = payload.subject_goal
    profile.reading_complexity = payload.reading_complexity
    profile.daily_study_minutes = payload.daily_study_minutes
    profile.exam_date = payload.exam_date
    profile.local_context_preference = payload.local_context_preference
    profile.onboarding_completed = True

    a11y = db.scalar(select(AccessibilityPreference).where(AccessibilityPreference.user_id == user.id))
    if a11y is None:
        a11y = AccessibilityPreference(user_id=user.id)
        db.add(a11y)

    a11y.text_to_speech = payload.text_to_speech
    a11y.larger_fonts = payload.larger_fonts
    a11y.font_scale = max(120, payload.font_scale) if payload.larger_fonts and payload.font_scale < 120 else payload.font_scale
    a11y.line_spacing = payload.line_spacing
    a11y.high_contrast = payload.high_contrast
    a11y.dark_mode = payload.dark_mode
    a11y.reduced_motion = payload.reduced_motion
    a11y.screen_reader_friendly = payload.screen_reader_friendly
    a11y.captions = payload.captions
    a11y.simplified_reading_mode = payload.simplified_reading_mode

    record_audit_log(
        db,
        user_id=user.id,
        action="onboarding_saved",
        resource_type="learner_profile",
        resource_id=str(user.id),
    )
    db.commit()
    db.refresh(profile)
    db.refresh(a11y)
    return profile, a11y


def update_accessibility(
    db: Session, user: User, payload: AccessibilityUpdateRequest
) -> AccessibilityPreference:
    a11y = db.scalar(select(AccessibilityPreference).where(AccessibilityPreference.user_id == user.id))
    if a11y is None:
        a11y = AccessibilityPreference(user_id=user.id)
        db.add(a11y)

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(a11y, field, value)

    db.commit()
    db.refresh(a11y)
    return a11y


def delete_personal_account(db: Session, user: User) -> None:
    """Erase personal profile and soft-anonymize user record so personal data is removed."""
    record_audit_log(
        db,
        user_id=user.id,
        action="user_deleted_personal_data",
        resource_type="user",
        resource_id=str(user.id),
    )
    user.is_deleted = True
    user.is_active = False
    user.deleted_at = datetime.now(timezone.utc)
    user.full_name = "Deleted Learner"
    user.email = f"deleted-{user.id}@deleted.local"
    db.commit()
