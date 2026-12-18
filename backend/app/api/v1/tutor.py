"""Personal AI Tutor and provider status endpoints."""

import json
from typing import List

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.rate_limit import limiter
from app.db.session import get_db
from app.models.models import ChatMessage, Document, LearningSession, SourceCitation, User
from app.schemas.learning import TutorAnswerResponse, TutorAskRequest
from app.services.ai_provider import ai_manager
from app.services.tutor_service import answer_tutor_question


router = APIRouter(tags=["tutor"])


@router.get("/tutor/status")
def get_tutor_ai_status(current_user: User = Depends(get_current_user)) -> dict:
    return ai_manager.status()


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
        .limit(20)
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
                    "breakdown": json.loads(m.explanation_breakdown_json) if m.explanation_breakdown_json else None,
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
                "document_id": s.document_id,
                "document_title": doc_title,
                "teaching_mode": s.teaching_mode,
                "language": s.language,
                "created_at": s.created_at.isoformat(),
                "messages": msg_list,
            }
        )
    return out
