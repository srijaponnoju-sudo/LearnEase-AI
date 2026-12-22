"""Learner context loader separating onboarding preference from topic-specific demonstrated mastery."""

from dataclasses import dataclass, field
from typing import Dict, List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import (
    ChatMessage,
    LearnerMemoryItem,
    LearnerProfile,
    MisconceptionRecord,
    TopicMastery,
)


@dataclass
class LearnerContext:
    user_id: int
    preferred_name: str
    preferred_language: str
    initial_preference_level: str
    reading_complexity: str
    learning_pace: str
    preferred_teaching_mode: str
    local_context: str
    subject_goal: str
    education_context: Optional[str]
    topic_mastery_estimate: float = 0.0
    topic_mastery_confidence: float = 0.0
    topic_demonstrated_level: Optional[str] = None
    topic_attempt_count: int = 0
    topic_difficulty_level: int = 1
    active_misconceptions: List[Dict[str, str]] = field(default_factory=list)
    recent_history_snippet: str = ""
    relevant_memories: List[Dict[str, str]] = field(default_factory=list)


class LearnerContextManager:
    """Loads authenticated, user-scoped context without mixing onboarding preference with verified mastery."""

    def load(
        self,
        db: Session,
        *,
        user_id: int,
        topic: str,
        session_id: Optional[int] = None,
        requested_language: Optional[str] = None,
        requested_mode: Optional[str] = None,
    ) -> LearnerContext:
        profile = db.scalar(select(LearnerProfile).where(LearnerProfile.user_id == user_id))
        lang = requested_language or (profile.preferred_language if profile else "te")
        mode = requested_mode or (profile.preferred_teaching_mode if profile and profile.preferred_teaching_mode else "patient")

        # Load topic-specific mastery independently of global onboarding level
        tm = db.scalar(
            select(TopicMastery).where(
                TopicMastery.user_id == user_id,
                TopicMastery.topic.ilike(topic),
            )
        )

        # Load active misconceptions for this topic first, then up to 2 recent others
        topic_mcs = db.scalars(
            select(MisconceptionRecord)
            .where(
                MisconceptionRecord.user_id == user_id,
                MisconceptionRecord.status == "active",
            )
            .order_by(MisconceptionRecord.last_observed_at.desc())
            .limit(4)
        ).all()
        mc_list = [
            {
                "topic": m.topic,
                "category": m.category,
                "explanation": m.correct_explanation,
            }
            for m in topic_mcs
        ]

        # Short-term session history (only if session belongs to user)
        hist_text = ""
        if session_id is not None:
            prior = db.scalars(
                select(ChatMessage)
                .where(ChatMessage.session_id == session_id)
                .order_by(ChatMessage.created_at.desc())
                .limit(6)
            ).all()
            hist_text = "\n".join(f"{m.role}: {m.content[:240]}" for m in reversed(prior))

        # Long-term structured memories
        mems = db.scalars(
            select(LearnerMemoryItem)
            .where(LearnerMemoryItem.user_id == user_id)
            .order_by(LearnerMemoryItem.updated_at.desc())
            .limit(8)
        ).all()
        mem_list = [
            {"type": m.memory_type, "topic": m.topic or "", "value": m.memory_value[:200]}
            for m in mems
        ]

        edu_ctx = None
        if profile:
            edu_ctx = profile.education_level or profile.learner_identity

        return LearnerContext(
            user_id=user_id,
            preferred_name=(profile.preferred_name if profile and profile.preferred_name else "Learner"),
            preferred_language=lang,
            initial_preference_level=(profile.knowledge_level if profile and profile.knowledge_level else "beginner"),
            reading_complexity=(profile.reading_complexity if profile else "beginner"),
            learning_pace=(profile.learning_pace if profile and profile.learning_pace else "moderate"),
            preferred_teaching_mode=mode,
            local_context=(profile.local_context_preference if profile else "everyday_life"),
            subject_goal=(profile.subject_goal if profile else "General Learning"),
            education_context=edu_ctx,
            topic_mastery_estimate=tm.estimated_mastery if tm else 0.0,
            topic_mastery_confidence=tm.mastery_confidence if tm else 0.0,
            topic_demonstrated_level=(tm.knowledge_level if tm and (tm.attempt_count > 0 or tm.explanation_score > 0) else None),
            topic_attempt_count=tm.attempt_count if tm else 0,
            topic_difficulty_level=tm.difficulty_level if tm else 1,
            active_misconceptions=mc_list,
            recent_history_snippet=hist_text,
            relevant_memories=mem_list,
        )


context_manager = LearnerContextManager()
