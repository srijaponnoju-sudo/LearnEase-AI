"""Consent-gated Teacher/Mentor Space and Admin Operations service."""

from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.models import (
    Assignment,
    AssignmentSubmission,
    ContentReview,
    Document,
    MisconceptionRecord,
    QuestionAttempt,
    TeacherConsent,
    TopicMastery,
    User,
)


def set_teacher_consent(db: Session, *, student_id: int, teacher_id: int, consented: bool) -> TeacherConsent:
    teacher = db.scalar(select(User).where(User.id == teacher_id, User.role.in_(("teacher", "parent", "admin"))))
    if teacher is None:
        raise HTTPException(status_code=404, detail="Teacher or parent account not found.")

    rec = db.scalar(
        select(TeacherConsent).where(
            TeacherConsent.student_id == student_id,
            TeacherConsent.teacher_id == teacher_id,
        )
    )
    now = datetime.now(timezone.utc)
    if rec is None:
        rec = TeacherConsent(
            student_id=student_id,
            teacher_id=teacher_id,
            consented=consented,
            granted_at=now,
            revoked_at=None if consented else now,
        )
        db.add(rec)
    else:
        rec.consented = consented
        if consented:
            rec.granted_at = now
            rec.revoked_at = None
        else:
            rec.revoked_at = now

    db.commit()
    db.refresh(rec)
    return rec


def list_consented_students_overview(db: Session, *, teacher_id: int) -> List[Dict[str, Any]]:
    """Return ONLY students who explicitly granted active consent to this teacher."""
    consents = db.scalars(
        select(TeacherConsent).where(
            TeacherConsent.teacher_id == teacher_id,
            TeacherConsent.consented.is_(True),
        )
    ).all()

    results: List[Dict[str, Any]] = []
    for c in consents:
        student = db.get(User, c.student_id)
        if student is None or student.is_deleted:
            continue
        masteries = db.scalars(select(TopicMastery).where(TopicMastery.user_id == student.id)).all()
        misconceptions = db.scalars(
            select(MisconceptionRecord).where(
                MisconceptionRecord.user_id == student.id, MisconceptionRecord.status == "active"
            )
        ).all()
        avg_mastery = (
            round(sum(m.estimated_mastery for m in masteries) / len(masteries), 3)
            if masteries
            else 0.0
        )
        results.append(
            {
                "student_id": student.id,
                "student_name": student.full_name,
                "avg_mastery": avg_mastery,
                "weak_topics": [m.topic for m in masteries if m.estimated_mastery < 0.6],
                "active_misconceptions": [
                    {"id": mc.id, "topic": mc.topic, "category": mc.category, "evidence": mc.evidence_summary}
                    for mc in misconceptions
                ],
            }
        )
    return results


def override_question_score(
    db: Session, *, question_attempt_id: int, teacher_id: int, override_score: float, note: str
) -> QuestionAttempt:
    qa = db.get(QuestionAttempt, question_attempt_id)
    if qa is None:
        raise HTTPException(status_code=404, detail="Question attempt not found.")

    # Verify student granted consent to this teacher
    consent = db.scalar(
        select(TeacherConsent).where(
            TeacherConsent.student_id == qa.user_id,
            TeacherConsent.teacher_id == teacher_id,
            TeacherConsent.consented.is_(True),
        )
    )
    if consent is None:
        raise HTTPException(status_code=403, detail="Student consent required to review this response.")

    qa.teacher_override_score = override_score
    qa.feedback_text = f"{qa.feedback_text} | Teacher note: {note}"
    db.commit()
    db.refresh(qa)
    return qa


def get_admin_operational_metrics(db: Session) -> Dict[str, Any]:
    return {
        "total_users": db.scalar(select(func.count(User.id)).where(User.is_deleted.is_(False))) or 0,
        "total_documents": db.scalar(select(func.count(Document.id)).where(Document.is_deleted.is_(False))) or 0,
        "open_content_reports": db.scalar(
            select(func.count(ContentReview.id)).where(ContentReview.status == "open")
        )
        or 0,
        "total_assignments": db.scalar(select(func.count(Assignment.id))) or 0,
        "total_submissions": db.scalar(select(func.count(AssignmentSubmission.id))) or 0,
    }
