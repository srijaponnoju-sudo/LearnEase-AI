"""Personal AI Tutor, persistent session management, feedback, and provider status endpoints."""

import json
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.rate_limit import limiter
from app.db.session import get_db
from app.models.models import ChatMessage, Document, LearningSession, SourceCitation, User
from app.schemas.learning import (
    MessageFeedbackRequest,
    SessionRenameRequest,
    TutorAnswerResponse,
    TutorAskRequest,
)
from app.services.ai_provider import ai_manager
from app.services.tutor_service import answer_tutor_question


router = APIRouter(tags=["tutor"])


@router.get("/tutor/status")
def get_tutor_ai_status(current_user: User = Depends(get_current_user)) -> dict:
    return ai_manager.status()


@router.post("/tutor/status/check")
async def check_tutor_ai_health(current_user: User = Depends(get_current_user)) -> dict:
    return await ai_manager.check_health()


@router.post("/tutor/ask", response_model=TutorAnswerResponse)
@limiter.limit("30/minute")
async def ask_tutor(
    request: Request,
    payload: TutorAskRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TutorAnswerResponse:
    return await answer_tutor_question(db, user_id=current_user.id, payload=payload)


@router.get("/tutor/sessions")
def list_sessions(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> List[dict]:
    sessions = db.scalars(
        select(LearningSession)
        .where(LearningSession.user_id == current_user.id)
        .order_by(LearningSession.created_at.desc())
        .limit(30)
    ).all()
    out = []
    for s in sessions:
        msgs = db.scalars(
            select(ChatMessage).where(ChatMessage.session_id == s.id).order_by(ChatMessage.created_at)
        ).all()
        msg_list = []
        for m in msgs:
            cits = db.scalars(select(SourceCitation).where(SourceCitation.message_id == m.id)).all()
            msg_list.append(
                {
                    "id": m.id,
                    "role": m.role,
                    "content": m.content,
                    "language": m.language,
                    "ai_mode": m.ai_mode,
                    "evidence_status": m.evidence_status,
                    "abstained": m.abstained,
                    "helpful_feedback": m.helpful_feedback,
                    "breakdown": json.loads(m.explanation_breakdown_json) if m.explanation_breakdown_json else None,
                    "metadata": json.loads(m.metadata_json) if m.metadata_json else None,
                    "citations": [
                        {
                            "document_id": c.document_id,
                            "page_number": c.page_number,
                            "chapter": c.chapter,
                            "excerpt": c.excerpt,
                            "relevance_score": c.relevance_score,
                        }
                        for c in cits
                    ],
                }
            )
        doc_title = None
        if s.document_id:
            d = db.get(Document, s.document_id)
            doc_title = d.title if d else None
        out.append(
            {
                "id": s.id,
                "title": s.title or doc_title or "Study Chat",
                "document_id": s.document_id,
                "document_title": doc_title,
                "subject": s.subject,
                "teaching_mode": s.teaching_mode,
                "language": s.language,
                "created_at": s.created_at.isoformat(),
                "messages": msg_list,
            }
        )
    return out


@router.patch("/tutor/sessions/{session_id}")
def rename_session(
    session_id: int,
    payload: SessionRenameRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    session = db.scalar(
        select(LearningSession).where(
            LearningSession.id == session_id, LearningSession.user_id == current_user.id
        )
    )
    if session is None:
        raise HTTPException(status_code=404, detail="Conversation session not found.")
    session.title = payload.title.strip()
    db.commit()
    return {"id": session.id, "title": session.title}


@router.delete("/tutor/sessions/{session_id}/messages")
def clear_session_messages(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    session = db.scalar(
        select(LearningSession).where(
            LearningSession.id == session_id, LearningSession.user_id == current_user.id
        )
    )
    if session is None:
        raise HTTPException(status_code=404, detail="Conversation session not found.")
    db.execute(delete(ChatMessage).where(ChatMessage.session_id == session.id))
    db.commit()
    return {"status": "cleared", "session_id": session.id}


@router.delete("/tutor/sessions/{session_id}")
def delete_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    session = db.scalar(
        select(LearningSession).where(
            LearningSession.id == session_id, LearningSession.user_id == current_user.id
        )
    )
    if session is None:
        raise HTTPException(status_code=404, detail="Conversation session not found.")
    db.delete(session)
    db.commit()
    return {"status": "deleted", "session_id": session_id}


@router.post("/tutor/messages/{message_id}/feedback")
def rate_message_feedback(
    message_id: int,
    payload: MessageFeedbackRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    msg = db.scalar(
        select(ChatMessage)
        .join(LearningSession, ChatMessage.session_id == LearningSession.id)
        .where(ChatMessage.id == message_id, LearningSession.user_id == current_user.id)
    )
    if msg is None:
        raise HTTPException(status_code=404, detail="Message not found.")
    msg.helpful_feedback = payload.helpful
    db.commit()
    return {"id": msg.id, "helpful_feedback": msg.helpful_feedback}
