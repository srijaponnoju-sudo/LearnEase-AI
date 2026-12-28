"""Authentication, user profile, onboarding, and GDPR-style personal data deletion."""

import json
import logging
import secrets
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from typing import Tuple

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.deps import record_audit_log
from app.core.security import (
    create_token,
    hash_password,
    hash_reset_code,
    verify_password,
    verify_reset_code,
)
from app.models.models import (
    AccessibilityPreference,
    GamificationWallet,
    LearnerProfile,
    PasswordResetCode,
    User,
)
from app.schemas.auth import (
    AccessibilityUpdateRequest,
    OnboardingUpdateRequest,
    ProfilePreferencesPatchRequest,
    RegisterRequest,
)

logger = logging.getLogger("learnease.auth")


def register_user(db: Session, payload: RegisterRequest) -> Tuple[User, str, str]:
    normalized_email = payload.email.strip().lower()
    existing = db.scalar(select(User).where(User.email == normalized_email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    # Never allow unauthenticated self-registration as admin
    safe_role = payload.role if payload.role in ("student", "teacher", "parent") else "student"

    user = User(
        email=normalized_email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role=safe_role,
    )
    db.add(user)
    db.flush()

    db.add(
        LearnerProfile(
            user_id=user.id,
            preferred_language=payload.preferred_language or "te",
            education_level_id=None,
            education_level=None,
        )
    )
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

    access = create_token(str(user.id), user.role, "access", token_version=user.token_version)
    refresh = create_token(str(user.id), user.role, "refresh", token_version=user.token_version)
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

    access = create_token(str(user.id), user.role, "access", token_version=user.token_version)
    refresh = create_token(str(user.id), user.role, "refresh", token_version=user.token_version)
    return user, access, refresh


def send_reset_email(to_email: str, code: str) -> None:
    """Send a 6-digit password reset code using SMTP settings from .env (safe no-op if unconfigured)."""
    settings = get_settings()
    if not settings.smtp_host.strip():
        logger.info("SMTP_HOST not configured; password reset code generated without SMTP delivery.")
        return

    msg = EmailMessage()
    msg["Subject"] = "LearnEase AI — Your 6-digit Password Reset Code"
    msg["From"] = settings.smtp_from
    msg["To"] = to_email
    msg.set_content(
        f"Your LearnEase AI password reset code is: {code}\n\n"
        "This code expires in 10 minutes and can only be used once.\n"
        "If you did not request a password reset, you can safely ignore this email."
    )
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
        if settings.smtp_use_tls:
            server.starttls()
        if settings.smtp_user.strip():
            server.login(settings.smtp_user, settings.smtp_password)
        server.send_message(msg)


def request_password_reset(db: Session, email: str) -> None:
    """Generate a hashed, single-use, 10-minute 6-digit code without revealing account existence."""
    normalized = email.strip().lower()
    user = db.scalar(select(User).where(User.email == normalized))
    if user is None or user.is_deleted or not user.is_active:
        return

    prior_codes = db.scalars(
        select(PasswordResetCode).where(
            PasswordResetCode.user_id == user.id,
            PasswordResetCode.used.is_(False),
        )
    ).all()
    for pc in prior_codes:
        pc.used = True

    code = f"{secrets.randbelow(1_000_000):06d}"
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)
    db.add(
        PasswordResetCode(
            user_id=user.id,
            code_hash=hash_reset_code(code),
            expires_at=expires_at,
            attempts=0,
            used=False,
        )
    )
    record_audit_log(
        db,
        user_id=user.id,
        action="password_reset_requested",
        resource_type="user",
        resource_id=str(user.id),
    )
    db.commit()
    try:
        send_reset_email(user.email, code)
    except Exception as exc:
        logger.warning("SMTP delivery failed (%s); code remains stored hashed.", type(exc).__name__)


def reset_password_with_code(db: Session, *, email: str, code: str, new_password: str) -> None:
    """Verify 6-digit code (10 min, single use, max 5 attempts), update password, and invalidate old sessions."""
    normalized = email.strip().lower()
    user = db.scalar(select(User).where(User.email == normalized))
    if user is None or user.is_deleted or not user.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset code.")

    record = db.scalar(
        select(PasswordResetCode)
        .where(
            PasswordResetCode.user_id == user.id,
            PasswordResetCode.used.is_(False),
        )
        .order_by(PasswordResetCode.created_at.desc())
    )
    if record is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset code.")

    now = datetime.now(timezone.utc)
    exp = record.expires_at if record.expires_at.tzinfo else record.expires_at.replace(tzinfo=timezone.utc)
    if exp < now:
        record.used = True
        db.commit()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset code has expired.")

    if record.attempts >= 5:
        record.used = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Maximum 5 verification attempts exceeded. Please request a new reset code.",
        )

    if not verify_reset_code(code, record.code_hash):
        record.attempts += 1
        if record.attempts >= 5:
            record.used = True
        db.commit()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset code.")

    record.used = True
    user.password_hash = hash_password(new_password)
    user.token_version += 1
    record_audit_log(
        db,
        user_id=user.id,
        action="password_reset_completed",
        resource_type="user",
        resource_id=str(user.id),
    )
    db.commit()


def _derive_teaching_mode(
    teaching_preferences: list[str],
    explicit_mode: str | None,
) -> str:
    if explicit_mode:
        return explicit_mode
    prefs = set(teaching_preferences or [])
    if "visual_explanations" in prefs:
        return "visual"
    if "question_based" in prefs:
        return "socratic"
    if "practical_examples" in prefs:
        return "practical"
    if "detailed_explanations" in prefs:
        return "exam_coach"
    return "patient"


def _derive_reading_complexity(knowledge_level: str, explicit_complexity: str, provided: bool) -> str:
    if provided:
        return explicit_complexity
    if knowledge_level in ("start_from_zero", "beginner", "assess_my_level"):
        return "beginner"
    if knowledge_level == "intermediate":
        return "intermediate"
    if knowledge_level == "advanced":
        return "advanced"
    return explicit_complexity


def save_onboarding(
    db: Session, user: User, payload: OnboardingUpdateRequest
) -> Tuple[LearnerProfile, AccessibilityPreference]:
    profile = db.scalar(select(LearnerProfile).where(LearnerProfile.user_id == user.id))
    if profile is None:
        profile = LearnerProfile(user_id=user.id)
        db.add(profile)

    fields_set = payload.model_fields_set

    if payload.preferred_name and payload.preferred_name.strip():
        profile.preferred_name = payload.preferred_name.strip()
        user.full_name = payload.preferred_name.strip()
    profile.preferred_language = payload.preferred_language
    profile.additional_languages_json = json.dumps(payload.additional_languages or ["en"])
    profile.learner_identity = payload.learner_identity
    profile.education_level_id = payload.education_level_id
    profile.education_level = (
        payload.education_level.strip()
        if payload.education_level and payload.education_level.strip()
        else None
    )
    profile.board_id = payload.board_id
    profile.class_or_year = payload.class_or_year
    profile.stream_id = payload.stream_id
    profile.selected_subjects_json = json.dumps(payload.selected_subjects or [])

    topics_clean = [t.strip() for t in (payload.topics_of_interest or []) if t.strip()]
    derived_goal = (
        (payload.subject_goal or "").strip()
        or (", ".join(topics_clean) if topics_clean else "")
        or (", ".join(payload.selected_subjects) if payload.selected_subjects else "")
        or "General Learning"
    )
    profile.subject_goal = derived_goal[:200]
    profile.topics_of_interest_json = json.dumps(topics_clean)
    profile.short_term_goal = payload.short_term_goal.strip() if payload.short_term_goal else None
    profile.long_term_goal = payload.long_term_goal.strip() if payload.long_term_goal else None
    profile.existing_knowledge = payload.existing_knowledge.strip() if payload.existing_knowledge else None

    profile.knowledge_level = payload.knowledge_level
    profile.learning_pace = payload.learning_pace
    profile.reading_complexity = _derive_reading_complexity(
        payload.knowledge_level,
        payload.reading_complexity,
        "reading_complexity" in fields_set,
    )
    t_prefs = list(payload.teaching_preferences) if payload.teaching_preferences else ["simple_explanations"]
    profile.teaching_preferences_json = json.dumps(t_prefs)
    profile.preferred_teaching_mode = _derive_teaching_mode(t_prefs, payload.preferred_teaching_mode)

    profile.daily_study_minutes = payload.daily_study_minutes
    profile.exam_date = payload.exam_date
    profile.local_context_preference = payload.local_context_preference
    profile.onboarding_path = payload.onboarding_path or (
        "quick_start" if not payload.education_level_id and not payload.education_level else "personalised"
    )
    profile.diagnostic_skipped = payload.diagnostic_skipped
    profile.onboarding_completed = True

    a11y = db.scalar(select(AccessibilityPreference).where(AccessibilityPreference.user_id == user.id))
    if a11y is None:
        a11y = AccessibilityPreference(user_id=user.id)
        db.add(a11y)

    a11y_fields = {
        "text_to_speech",
        "larger_fonts",
        "font_scale",
        "line_spacing",
        "high_contrast",
        "dark_mode",
        "reduced_motion",
        "screen_reader_friendly",
        "captions",
        "simplified_reading_mode",
    }
    if fields_set & a11y_fields:
        if "text_to_speech" in fields_set:
            a11y.text_to_speech = payload.text_to_speech
        if "larger_fonts" in fields_set:
            a11y.larger_fonts = payload.larger_fonts
        if "font_scale" in fields_set or "larger_fonts" in fields_set:
            scale = payload.font_scale if "font_scale" in fields_set else a11y.font_scale
            a11y.font_scale = max(120, scale) if a11y.larger_fonts and scale < 120 else scale
        if "line_spacing" in fields_set:
            a11y.line_spacing = payload.line_spacing
        if "high_contrast" in fields_set:
            a11y.high_contrast = payload.high_contrast
        if "dark_mode" in fields_set:
            a11y.dark_mode = payload.dark_mode
        if "reduced_motion" in fields_set:
            a11y.reduced_motion = payload.reduced_motion
        if "screen_reader_friendly" in fields_set:
            a11y.screen_reader_friendly = payload.screen_reader_friendly
        if "captions" in fields_set:
            a11y.captions = payload.captions
        if "simplified_reading_mode" in fields_set:
            a11y.simplified_reading_mode = payload.simplified_reading_mode

    record_audit_log(
        db,
        user_id=user.id,
        action="onboarding_saved",
        resource_type="learner_profile",
        resource_id=str(user.id),
        detail=f"path={profile.onboarding_path}",
    )
    db.commit()
    db.refresh(profile)
    db.refresh(a11y)
    return profile, a11y


def update_profile_preferences(
    db: Session, user: User, payload: ProfilePreferencesPatchRequest
) -> LearnerProfile:
    """Partially update only the provided universal learner preferences for the authenticated user."""
    profile = db.scalar(select(LearnerProfile).where(LearnerProfile.user_id == user.id))
    if profile is None:
        profile = LearnerProfile(user_id=user.id)
        db.add(profile)

    data = payload.model_dump(exclude_unset=True)
    if "preferred_name" in data:
        clean_name = (data["preferred_name"] or "").strip()
        profile.preferred_name = clean_name or None
        if clean_name:
            user.full_name = clean_name
    if "preferred_language" in data and data["preferred_language"]:
        profile.preferred_language = data["preferred_language"]
    if "additional_languages" in data and data["additional_languages"] is not None:
        profile.additional_languages_json = json.dumps(data["additional_languages"])
    if "learner_identity" in data:
        profile.learner_identity = data["learner_identity"]
    if "education_level_id" in data:
        profile.education_level_id = data["education_level_id"] or None
    if "education_level" in data:
        profile.education_level = (data["education_level"] or "").strip() or None
    if "board_id" in data:
        profile.board_id = data["board_id"]
    if "class_or_year" in data:
        profile.class_or_year = data["class_or_year"]
    if "stream_id" in data:
        profile.stream_id = data["stream_id"]
    if "selected_subjects" in data and data["selected_subjects"] is not None:
        profile.selected_subjects_json = json.dumps(data["selected_subjects"])
    if "subject_goal" in data and data["subject_goal"]:
        profile.subject_goal = data["subject_goal"].strip()[:200]
    if "topics_of_interest" in data and data["topics_of_interest"] is not None:
        profile.topics_of_interest_json = json.dumps([t.strip() for t in data["topics_of_interest"] if t.strip()])
    if "short_term_goal" in data:
        profile.short_term_goal = (data["short_term_goal"] or "").strip() or None
    if "long_term_goal" in data:
        profile.long_term_goal = (data["long_term_goal"] or "").strip() or None
    if "existing_knowledge" in data:
        profile.existing_knowledge = (data["existing_knowledge"] or "").strip() or None
    if "reading_complexity" in data and data["reading_complexity"]:
        profile.reading_complexity = data["reading_complexity"]
    if "learning_pace" in data and data["learning_pace"]:
        profile.learning_pace = data["learning_pace"]
    if "knowledge_level" in data and data["knowledge_level"]:
        profile.knowledge_level = data["knowledge_level"]
    if "teaching_preferences" in data and data["teaching_preferences"] is not None:
        t_prefs = list(data["teaching_preferences"]) or ["simple_explanations"]
        profile.teaching_preferences_json = json.dumps(t_prefs)
        if "preferred_teaching_mode" not in data:
            profile.preferred_teaching_mode = _derive_teaching_mode(t_prefs, None)
    if "preferred_teaching_mode" in data and data["preferred_teaching_mode"]:
        profile.preferred_teaching_mode = data["preferred_teaching_mode"]
    if "daily_study_minutes" in data and data["daily_study_minutes"] is not None:
        profile.daily_study_minutes = data["daily_study_minutes"]
    if "exam_date" in data:
        profile.exam_date = data["exam_date"]
    if "local_context_preference" in data and data["local_context_preference"]:
        profile.local_context_preference = data["local_context_preference"]

    record_audit_log(
        db,
        user_id=user.id,
        action="profile_preferences_updated",
        resource_type="learner_profile",
        resource_id=str(user.id),
    )
    db.commit()
    db.refresh(profile)
    return profile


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
