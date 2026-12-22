"""LearnEase AI Agent endpoints: orchestration chat, tool registry, persistent memory, lesson save, revision & voice status."""

import json
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.rate_limit import limiter
from app.db.session import get_db
from app.models.models import (
    AgentActionLog,
    GeneratedResource,
    StudyPlanTask,
    TopicMastery,
    User,
)
from app.services.adaptive_service import get_or_create_topic_mastery
from app.services.agent.learning_agent import learning_agent
from app.services.agent.memory_service import learning_memory
from app.services.agent.schemas import (
    AddRevisionRequest,
    AgentChatRequest,
    AgentChatResponse,
    MemoryCreateRequest,
    MemoryItemOut,
    MemoryUpdateRequest,
    SaveAgentLessonRequest,
    ToolExecuteRequest,
)
from app.services.agent.tool_registry import ToolExecutionContext, tool_executor, tool_registry
from app.services.agent.voice_provider import get_voice_status
from app.services.curriculum_catalog import get_questions_for_selection


router = APIRouter(tags=["learning-agent"])


@router.post("/agent/chat", response_model=AgentChatResponse)
@limiter.limit("30/minute")
async def agent_chat(
    request: Request,
    payload: AgentChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AgentChatResponse:
    return await learning_agent.handle_message(db, user_id=current_user.id, payload=payload)


@router.post("/agent/chat/stream")
@limiter.limit("30/minute")
async def agent_chat_stream(
    request: Request,
    payload: AgentChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    """SSE stream for LearnEase AI Agent responses while preserving full persistence & citations."""
    res = await learning_agent.handle_message(db, user_id=current_user.id, payload=payload)

    async def _event_stream():
        words = res.answer.split(" ")
        for idx in range(0, len(words), 10):
            piece = " ".join(words[idx : idx + 10])
            if idx + 10 < len(words):
                piece += " "
            yield f"data: {json.dumps({'type': 'delta', 'text': piece}, ensure_ascii=False)}\n\n"
        yield f"data: {json.dumps({'type': 'complete', 'response': res.model_dump(mode='json')}, ensure_ascii=False)}\n\n"

    return StreamingResponse(_event_stream(), media_type="text/event-stream")


@router.get("/agent/tools")
def list_registered_tools(current_user: User = Depends(get_current_user)) -> dict:
    tools = tool_registry.list_tools()
    return {"count": len(tools), "tools": tools}


@router.post("/agent/tools/execute")
async def execute_approved_tool(
    payload: ToolExecuteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    if tool_registry.get(payload.tool_name) is None:
        raise HTTPException(status_code=400, detail=f"Unknown or unapproved tool: '{payload.tool_name}'.")
    prof = current_user.learner_profile
    ctx = ToolExecutionContext(
        db=db,
        user_id=current_user.id,
        language=(prof.preferred_language if prof else "te"),
        subject=str(payload.arguments.get("subject") or "General"),
        topic=str(payload.arguments.get("topic") or "General"),
        teaching_level=(prof.knowledge_level if prof else "beginner"),
        local_context=(prof.local_context_preference if prof else "everyday_life"),
    )
    result, record = await tool_executor.execute(ctx=ctx, tool_name=payload.tool_name, raw_args=payload.arguments)
    if record.status == "error":
        raise HTTPException(status_code=422, detail=record.summary)
    db.commit()
    return {"record": record.model_dump(), "result": result}


@router.get("/agent/memory", response_model=List[MemoryItemOut])
def get_my_memory(
    memory_type: Optional[str] = None,
    topic: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[MemoryItemOut]:
    rows = learning_memory.list_memories(db, user_id=current_user.id, memory_type=memory_type, topic=topic)
    return [
        MemoryItemOut(
            id=r.id,
            memory_type=r.memory_type,
            subject=r.subject,
            topic=r.topic,
            memory_key=r.memory_key,
            memory_value=r.memory_value,
            confidence=r.confidence,
            source_ref=r.source_ref,
            updated_at=r.updated_at,
        )
        for r in rows
    ]


@router.post("/agent/memory", response_model=MemoryItemOut, status_code=status.HTTP_201_CREATED)
def upsert_my_memory(
    payload: MemoryCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MemoryItemOut:
    item = learning_memory.upsert_memory(
        db,
        user_id=current_user.id,
        memory_type=payload.memory_type,
        subject=payload.subject,
        topic=payload.topic,
        memory_key=payload.memory_key,
        memory_value=payload.memory_value,
        confidence=payload.confidence,
        source_ref="learner_manual",
    )
    db.commit()
    db.refresh(item)
    return MemoryItemOut(
        id=item.id,
        memory_type=item.memory_type,
        subject=item.subject,
        topic=item.topic,
        memory_key=item.memory_key,
        memory_value=item.memory_value,
        confidence=item.confidence,
        source_ref=item.source_ref,
        updated_at=item.updated_at,
    )


@router.patch("/agent/memory/{memory_id}", response_model=MemoryItemOut)
def edit_my_memory(
    memory_id: int,
    payload: MemoryUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MemoryItemOut:
    item = learning_memory.update_memory(
        db,
        user_id=current_user.id,
        memory_id=memory_id,
        memory_value=payload.memory_value,
        confidence=payload.confidence,
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Learning memory record not found.")
    return MemoryItemOut(
        id=item.id,
        memory_type=item.memory_type,
        subject=item.subject,
        topic=item.topic,
        memory_key=item.memory_key,
        memory_value=item.memory_value,
        confidence=item.confidence,
        source_ref=item.source_ref,
        updated_at=item.updated_at,
    )


@router.delete("/agent/memory/{memory_id}")
def delete_my_memory(
    memory_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    ok = learning_memory.delete_memory(db, user_id=current_user.id, memory_id=memory_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Learning memory record not found.")
    return {"status": "deleted", "id": memory_id}


@router.delete("/agent/memory")
def clear_my_memory(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    count = learning_memory.clear_all_user_memory(db, user_id=current_user.id)
    return {"status": "cleared", "deleted_count": count}


@router.get("/agent/resume")
def get_agent_resume_prompt(
    language: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    lang = language or (current_user.learner_profile.preferred_language if current_user.learner_profile else "en")
    prompt = learning_memory.build_resume_prompt(db, user_id=current_user.id, language=lang)
    return {"has_history": prompt is not None, "resume_prompt": prompt}


@router.get("/agent/logs")
def get_my_agent_logs(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list:
    rows = db.scalars(
        select(AgentActionLog)
        .where(AgentActionLog.user_id == current_user.id)
        .order_by(AgentActionLog.created_at.desc())
        .limit(25)
    ).all()
    return [
        {
            "id": r.id,
            "intent": r.intent,
            "subject": r.subject,
            "topic": r.topic,
            "tools_used": json.loads(r.selected_tools_json or "[]"),
            "provider_mode": r.provider_mode,
            "ai_mode": r.ai_mode,
            "latency_ms": r.latency_ms,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.get("/agent/voice/status")
def voice_capabilities(current_user: User = Depends(get_current_user)) -> dict:
    return get_voice_status()


@router.post("/agent/save-lesson")
def save_agent_lesson_to_library(
    payload: SaveAgentLessonRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    res = GeneratedResource(
        user_id=current_user.id,
        document_id=payload.document_id,
        chapter=payload.topic,
        resource_type=payload.resource_type,
        language=payload.language,
        title=payload.title,
        content_json=json.dumps(payload.content, ensure_ascii=False),
        evidence_status="ai_generated_example",
        ai_mode=payload.ai_mode,
        source_ref_json=json.dumps([]),
        saved_to_library=True,
    )
    db.add(res)
    db.commit()
    db.refresh(res)
    return {"id": res.id, "title": res.title, "saved": True}


@router.post("/agent/add-revision")
def add_topic_to_revision(
    payload: AddRevisionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    tm = get_or_create_topic_mastery(db, user_id=current_user.id, subject=payload.subject, topic=payload.topic)
    due = datetime.now(timezone.utc) + timedelta(days=1)
    tm.next_revision_at = due
    tm.kanban_status = "practising" if tm.kanban_status == "to_learn" else tm.kanban_status
    task = StudyPlanTask(
        user_id=current_user.id,
        subject=payload.subject,
        topic=payload.topic,
        task_type="revision",
        scheduled_date=due.strftime("%Y-%m-%d"),
        estimated_minutes=20,
        priority=1,
        status="pending",
        reason=payload.reason,
    )
    db.add(task)
    db.commit()
    return {"topic": tm.topic, "scheduled_date": task.scheduled_date, "task_id": task.id}


@router.get("/agent/diagnostic/{topic}")
def get_topic_specific_diagnostic(
    topic: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    tm = db.scalar(
        select(TopicMastery).where(
            TopicMastery.user_id == current_user.id,
            TopicMastery.topic.ilike(f"%{topic}%"),
        )
    )
    qs = get_questions_for_selection(subject=topic)
    if not qs:
        qs = [q for q in get_questions_for_selection() if topic.lower() in q["topic"].lower()][:3]
    return {
        "topic": topic,
        "current_estimate": tm.estimated_mastery if tm else 0.0,
        "confidence": tm.mastery_confidence if tm else 0.0,
        "demonstrated_level": tm.knowledge_level if tm and tm.attempt_count > 0 else None,
        "global_preference": current_user.learner_profile.knowledge_level if current_user.learner_profile else "beginner",
        "questions": qs[:5],
    }
