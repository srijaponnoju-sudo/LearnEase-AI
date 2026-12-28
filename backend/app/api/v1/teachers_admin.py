"""Consent-gated Teacher/Mentor endpoints, content trust reporting, and RBAC Admin endpoints."""

from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_roles
from app.db.session import get_db
from app.models.models import Assignment, ContentReview, Document, TeacherConsent, User
from app.schemas.learning import AssignmentCreateRequest, ContentReportRequest, TeacherConsentRequest
from app.services.teacher_admin_service import (
    get_admin_operational_metrics,
    list_consented_students_overview,
    override_question_score,
    set_teacher_consent,
)


router = APIRouter(tags=["teachers-admin-moderation"])


@router.get("/teachers/directory")
def list_available_teachers(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list:
    teachers = db.scalars(
        select(User).where(User.role.in_(["teacher", "parent"]), User.is_deleted.is_(False), User.is_active.is_(True))
    ).all()
    consents = {
        c.teacher_id: c.consented
        for c in db.scalars(select(TeacherConsent).where(TeacherConsent.student_id == current_user.id)).all()
    }
    return [
        {"id": t.id, "full_name": t.full_name, "role": t.role, "consented": consents.get(t.id, False)}
        for t in teachers
    ]


@router.post("/teachers/consent")
def update_student_consent(
    payload: TeacherConsentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    rec = set_teacher_consent(
        db,
        student_id=current_user.id,
        teacher_id=payload.teacher_id,
        consented=payload.consented,
    )
    return {"teacher_id": rec.teacher_id, "consented": rec.consented}


@router.get("/teachers/students")
def teacher_view_students(
    teacher_user: User = Depends(require_roles("teacher", "parent", "admin")),
    db: Session = Depends(get_db),
) -> list:
    return list_consented_students_overview(db, teacher_id=teacher_user.id)


@router.post("/teachers/assignments")
def create_assignment(
    payload: AssignmentCreateRequest,
    teacher_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    a = Assignment(
        teacher_id=teacher_user.id,
        title=payload.title,
        subject=payload.subject,
        topic=payload.topic,
        instructions=payload.instructions,
        language=payload.language,
        due_date=payload.due_date,
    )
    db.add(a)
    db.commit()
    db.refresh(a)
    return {
        "id": a.id,
        "title": a.title,
        "subject": a.subject,
        "topic": a.topic,
        "language": a.language,
        "due_date": a.due_date,
    }


@router.get("/teachers/assignments")
def list_assignments(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list:
    rows = db.scalars(select(Assignment).order_by(Assignment.created_at.desc()).limit(30)).all()
    return [
        {
            "id": a.id,
            "title": a.title,
            "subject": a.subject,
            "topic": a.topic,
            "instructions": a.instructions,
            "language": a.language,
            "due_date": a.due_date,
        }
        for a in rows
    ]


@router.patch("/teachers/questions/{question_attempt_id}/override")
def teacher_override_score(
    question_attempt_id: int,
    override_score: float,
    note: str = "Reviewed by teacher",
    teacher_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    qa = override_question_score(
        db,
        question_attempt_id=question_attempt_id,
        teacher_id=teacher_user.id,
        override_score=override_score,
        note=note,
    )
    return {"question_attempt_id": qa.id, "teacher_override_score": qa.teacher_override_score}


@router.post("/content/report")
def report_content(
    payload: ContentReportRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    rep = ContentReview(
        reporter_id=current_user.id,
        resource_type=payload.resource_type,
        resource_id=payload.resource_id,
        reason=payload.reason,
        status="open",
    )
    db.add(rep)
    db.commit()
    db.refresh(rep)
    return {"id": rep.id, "status": rep.status}


@router.get("/admin/metrics")
def admin_metrics(
    admin_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> dict:
    return get_admin_operational_metrics(db)


@router.get("/admin/reports")
def admin_list_reports(
    admin_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> List[dict]:
    rows = db.scalars(select(ContentReview).order_by(ContentReview.created_at.desc())).all()
    return [
        {
            "id": r.id,
            "resource_type": r.resource_type,
            "resource_id": r.resource_id,
            "reason": r.reason,
            "status": r.status,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.get("/admin/users")
def admin_list_users(
    admin_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> List[dict]:
    users = db.scalars(select(User).where(User.is_deleted.is_(False)).order_by(User.id)).all()
    return [
        {"id": u.id, "email": u.email, "full_name": u.full_name, "role": u.role, "is_active": u.is_active}
        for u in users
    ]
