"""LearningAgent orchestrator connecting context, intent, planning, tools, RAG, response generation, memory, and safe logs."""

import json
import time
from typing import Any, Dict, List, Optional, Set, Tuple

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import (
    AgentActionLog,
    ChatMessage,
    LearningSession,
    SourceCitation,
)
from app.schemas.learning import CitationOut
from app.services.agent.context_manager import context_manager
from app.services.agent.intent_classifier import IntentClassifier
from app.services.agent.memory_service import learning_memory
from app.services.agent.response_generator import response_generator
from app.services.agent.safe_verifier import extract_math_or_code
from app.services.agent.safety_validator import safety_validator
from app.services.agent.schemas import (
    AgentChatRequest,
    AgentChatResponse,
    ToolCallRecord,
)
from app.services.agent.teaching_planner import teaching_planner
from app.services.agent.tool_registry import ToolExecutionContext, tool_executor


class LearningAgent:
    """
    15-step universal educational agent:
    Context -> Intent -> Clarification check -> Topic mastery -> TeachingPlan -> Tool execution
    -> Safety & grounding validation -> Structured response -> Memory update -> Action log.
    """

    def __init__(self) -> None:
        self.classifier = IntentClassifier()

    async def handle_message(
        self,
        db: Session,
        *,
        user_id: int,
        payload: AgentChatRequest,
    ) -> AgentChatResponse:
        t0 = time.perf_counter()

        # 1. Resolve or create user-isolated conversation session
        session: Optional[LearningSession] = None
        if payload.session_id is not None:
            session = db.scalar(
                select(LearningSession).where(
                    LearningSession.id == payload.session_id,
                    LearningSession.user_id == user_id,
                )
            )

        fallback_topic = session.topic if session else None
        fallback_subject = session.subject if session else None

        # 2. Classify intent, subject, topic & language
        classified = self.classifier.classify(
            message=payload.question,
            explicit_document_id=payload.document_id or (session.document_id if session else None),
            explicit_subject=payload.subject,
            explicit_topic=payload.topic,
            action_hint=payload.action_hint,
            fallback_topic=fallback_topic,
            fallback_subject=fallback_subject,
        )

        # 3. Load learner profile, topic-specific mastery, misconceptions, and memory
        inferred_script_lang: Optional[str] = None
        if classified.detected_language in ("te", "mixed_te_en"):
            inferred_script_lang = "te"
        elif classified.detected_language in ("hi", "mixed_hi_en"):
            inferred_script_lang = "hi"
        requested_lang = payload.language or classified.explicit_target_language or inferred_script_lang
        ctx = context_manager.load(
            db,
            user_id=user_id,
            topic=classified.topic,
            session_id=session.id if session else None,
            requested_language=requested_lang,
            requested_mode=payload.teaching_mode,
        )

        if session is None:
            session = LearningSession(
                user_id=user_id,
                title=payload.question.strip()[:60] or f"Learn {classified.topic}",
                document_id=payload.document_id,
                subject=classified.subject,
                chapter=payload.chapter,
                topic=classified.topic,
                teaching_mode=ctx.preferred_teaching_mode,
                language=ctx.preferred_language,
            )
            db.add(session)
            db.flush()
        else:
            session.teaching_mode = ctx.preferred_teaching_mode
            session.language = ctx.preferred_language
            if payload.document_id is not None:
                session.document_id = payload.document_id
            if classified.subject != "General":
                session.subject = classified.subject
            if classified.topic != "General":
                session.topic = classified.topic

        # Persist user message (sanitized for injection flags without breaking original study text)
        db.add(
            ChatMessage(
                session_id=session.id,
                role="user",
                content=payload.question,
                language=ctx.preferred_language,
                ai_mode="deterministic_fallback",
                evidence_status="evidence_available",
            )
        )

        # 4. Plan teaching strategy & tool execution list
        plan = teaching_planner.plan(ctx=ctx, classified=classified, action_hint=payload.action_hint)
        detected_vc = extract_math_or_code(payload.question)
        if detected_vc.get("code") and "run_python_safely" not in plan.selected_tools:
            plan.selected_tools.append("run_python_safely")
        if detected_vc.get("math") and "verify_math_expression" not in plan.selected_tools:
            plan.selected_tools.append("verify_math_expression")

        # 5. Execute approved typed backend tools
        tool_ctx = ToolExecutionContext(
            db=db,
            user_id=user_id,
            language=ctx.preferred_language,
            subject=classified.subject,
            topic=classified.topic,
            teaching_level=plan.teaching_level,
            document_id=payload.document_id or session.document_id,
            local_context=ctx.local_context,
        )
        tool_outputs: Dict[str, Any] = {}
        tools_used: List[ToolCallRecord] = []

        for tool_name in plan.selected_tools:
            args = self._build_tool_args(tool_name, payload.question, classified.subject, classified.topic, plan.teaching_level, tool_ctx.document_id, ctx.preferred_language)
            result, rec = await tool_executor.execute(ctx=tool_ctx, tool_name=tool_name, raw_args=args)
            tools_used.append(rec)
            if rec.status == "success" and result is not None:
                tool_outputs[tool_name] = result

        # 6. Collect verified citations ONLY from actual retrieval tool output
        citations: List[CitationOut] = []
        allowed_doc_pages: Set[Tuple[int, int]] = set()
        abstained_doc = False
        doc_res = tool_outputs.get("retrieve_document_context")
        if plan.should_retrieve_docs:
            if doc_res and doc_res.get("sufficient") and doc_res.get("hits"):
                for h in doc_res["hits"][:3]:
                    citations.append(
                        CitationOut(
                            document_id=h["document_id"],
                            document_title=h["document_title"],
                            chunk_id=h["chunk_id"],
                            page_number=h["page_number"],
                            chapter=h["chapter"],
                            excerpt=h["excerpt"],
                            relevance_score=h["relevance_score"],
                        )
                    )
                    allowed_doc_pages.add((h["document_id"], h["page_number"]))
            else:
                abstained_doc = True

        # 7. Generate educational response via provider-independent LLM adapter
        raw_answer, llm_res, structured_lesson, practice_qs, follow_up, suggestions = await response_generator.generate(
            ctx=ctx,
            classified=classified,
            plan=plan,
            question=payload.question,
            tool_outputs=tool_outputs,
            citations=citations,
            abstained_doc=abstained_doc,
        )

        # 8. Validate safety, strip hidden reasoning, verify citations
        safe_answer, verified_citations = safety_validator.verify_safe_response(
            raw_answer,
            citations=citations,
            allowed_doc_pages=allowed_doc_pages,
        )

        # 9. Determine evidence status & honest grounding badge
        if classified.intent == "clarification":
            evidence_status = "ai_generated_example"
            grounding_source = "clarification"
        elif abstained_doc and classified.intent == "document_qa":
            evidence_status = "partially_supported"
            grounding_source = "uploaded_document"
        elif verified_citations and classified.intent == "document_qa":
            evidence_status = "source_verified"
            grounding_source = "uploaded_document"
        elif verified_citations and classified.intent == "mixed_qa":
            evidence_status = "evidence_available"
            grounding_source = "mixed"
        elif classified.intent == "progress_query":
            evidence_status = "source_verified"
            grounding_source = "learner_records"
        else:
            evidence_status = "ai_generated_example"
            grounding_source = "general_knowledge"

        # 10. Extract optional activity artifacts
        flashcards = tool_outputs.get("generate_flashcards", {}).get("flashcards", [])
        mind_map = tool_outputs.get("generate_mind_map")
        plan_rows = tool_outputs.get("generate_learning_plan", {}).get("plan", [])

        verification_payload: Optional[Dict[str, Any]] = None
        if "verify_math_expression" in tool_outputs or "run_python_safely" in tool_outputs:
            verification_payload = {}
            if "verify_math_expression" in tool_outputs:
                verification_payload["math"] = tool_outputs["verify_math_expression"]
            if "run_python_safely" in tool_outputs:
                verification_payload["code"] = tool_outputs["run_python_safely"]

        topic_progress = {
            "topic": classified.topic,
            "subject": classified.subject,
            "estimated_mastery": ctx.topic_mastery_estimate,
            "mastery_confidence": ctx.topic_mastery_confidence,
            "demonstrated_level": ctx.topic_demonstrated_level,
            "initial_preference_level": ctx.initial_preference_level,
            "attempt_count": ctx.topic_attempt_count,
            "active_difficulty": plan.difficulty_numeric,
        }

        # 11. Persist structured assistant message & verified citations
        metadata = {
            "intent": classified.intent,
            "subject": classified.subject,
            "topic": classified.topic,
            "teaching_level": plan.teaching_level,
            "difficulty_reason": plan.difficulty_reason,
            "provider_mode": llm_res.provider_mode,
            "provider_name": llm_res.provider,
            "provider_model": llm_res.model,
            "provider_note": llm_res.error_note,
            "grounding_source": grounding_source,
            "tools_used": [t.model_dump() for t in tools_used],
            "structured_lesson": structured_lesson.model_dump() if structured_lesson else None,
            "practice_questions": [q.model_dump() for q in practice_qs],
            "flashcards": flashcards,
            "mind_map": mind_map,
            "learning_plan": plan_rows,
            "topic_progress": topic_progress,
            "verification": verification_payload,
            "follow_up_question": follow_up,
            "suggestions": [s.model_dump() for s in suggestions],
        }
        msg = ChatMessage(
            session_id=session.id,
            role="assistant",
            content=safe_answer,
            language=ctx.preferred_language,
            ai_mode=llm_res.ai_mode,
            evidence_status=evidence_status,
            abstained=(abstained_doc and classified.intent == "document_qa"),
            metadata_json=json.dumps(metadata, ensure_ascii=False),
        )
        db.add(msg)
        db.flush()

        for c in verified_citations:
            db.add(
                SourceCitation(
                    message_id=msg.id,
                    document_id=c.document_id,
                    chunk_id=c.chunk_id,
                    page_number=c.page_number,
                    chapter=c.chapter,
                    excerpt=c.excerpt,
                    relevance_score=c.relevance_score,
                )
            )

        # 12. Update long-term structured learning memory selectively (not raw chat dump)
        if classified.topic != "General" and classified.intent in ("lesson_request", "learning_plan"):
            learning_memory.upsert_memory(
                db,
                user_id=user_id,
                memory_type="goal" if classified.intent == "learning_plan" else "lesson_progress",
                subject=classified.subject,
                topic=classified.topic,
                memory_key=f"{classified.intent}:{classified.topic.lower().replace(' ', '_')[:80]}",
                memory_value=f"Studied {classified.topic} ({plan.teaching_level.replace('_', ' ')}) in {ctx.preferred_language}.",
                confidence=0.8,
                source_ref=f"session:{session.id}",
            )

        # 13. Safe observability action log & daily mission progress (no secrets, no chain-of-thought)
        if classified.intent not in ("clarification", "progress_query") and not (
            abstained_doc and classified.intent == "document_qa"
        ):
            from app.services.engagement_service import award_xp_and_badges

            award_xp_and_badges(
                db,
                user_id=user_id,
                xp=10,
                coins=1,
                reason=f"Studied {classified.topic}",
                source_type="tutor_chat",
                mission_code="learn_concept",
                mission_increment=1,
                client_event_id=f"tutor_msg:{msg.id}",
            )

        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        db.add(
            AgentActionLog(
                user_id=user_id,
                session_id=session.id,
                intent=classified.intent,
                subject=classified.subject,
                topic=classified.topic,
                selected_tools_json=json.dumps([t.tool_name for t in tools_used]),
                provider_mode=llm_res.provider_mode,
                ai_mode=llm_res.ai_mode,
                latency_ms=latency_ms,
            )
        )
        db.commit()
        db.refresh(msg)

        resume_prompt = learning_memory.build_resume_prompt(db, user_id=user_id, language=ctx.preferred_language)

        return AgentChatResponse(
            session_id=session.id,
            message_id=msg.id,
            intent=classified.intent,
            subject=classified.subject,
            topic=classified.topic,
            answer=safe_answer,
            language=ctx.preferred_language,  # type: ignore[arg-type]
            teaching_mode=ctx.preferred_teaching_mode,  # type: ignore[arg-type]
            teaching_level=plan.teaching_level,
            difficulty_reason=plan.difficulty_reason,
            ai_mode=llm_res.ai_mode,  # type: ignore[arg-type]
            provider_mode=llm_res.provider_mode,  # type: ignore[arg-type]
            provider_name=llm_res.provider,
            provider_model=llm_res.model,
            provider_note=llm_res.error_note,
            evidence_status=evidence_status,  # type: ignore[arg-type]
            grounding_source=grounding_source,  # type: ignore[arg-type]
            abstained=(abstained_doc and classified.intent == "document_qa"),
            clarification_needed=classified.needs_clarification,
            citations=verified_citations,
            tools_used=tools_used,
            structured_lesson=structured_lesson,
            practice_questions=practice_qs,
            flashcards=flashcards,
            mind_map=mind_map,
            learning_plan=plan_rows,
            topic_progress=topic_progress,
            verification=verification_payload,
            follow_up_question=follow_up,
            suggestions=suggestions,
            resume_prompt=resume_prompt,
        )

    @staticmethod
    def _build_tool_args(
        tool_name: str,
        question: str,
        subject: str,
        topic: str,
        level: str,
        document_id: Optional[int],
        language: str,
    ) -> Dict[str, Any]:
        if tool_name in ("retrieve_document_context", "summarize_document_section", "extract_key_concepts", "search_uploaded_documents"):
            return {"query": question, "document_id": document_id, "subject": subject if subject != "General" else None, "top_k": 5}
        if tool_name in ("get_learning_history", "recommend_revision"):
            return {}
        if tool_name in ("simplify_explanation", "simplify_reading_level"):
            return {"topic": topic}
        if tool_name == "generate_learning_plan" or tool_name == "generate_revision_plan":
            return {"topic": topic, "daily_minutes": 30, "days": 7}
        if tool_name == "save_learning_progress":
            return {"topic": topic, "subject": subject, "summary": f"Started structured lesson on {topic} ({level})."}
        if tool_name == "prepare_text_for_speech":
            return {"text": question}
        if tool_name == "translate_learning_content":
            return {"text": question, "target_language": language}
        if tool_name == "verify_math_expression":
            vc = extract_math_or_code(question)
            return {"expression": vc.get("math") or question}
        if tool_name == "run_python_safely":
            vc = extract_math_or_code(question)
            return {"code": vc.get("code") or question}
        return {"topic": topic, "subject": subject, "level": level}


learning_agent = LearningAgent()
