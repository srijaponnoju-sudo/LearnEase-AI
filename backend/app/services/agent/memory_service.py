"""User-isolated persistent learning memory service (distinct from raw chat messages)."""

from typing import List, Optional

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.models import (
    LearnerMemoryItem,
    MisconceptionRecord,
    TopicMastery,
)


class LearningMemory:
    """Stores, updates, resumes, corrects, and deletes structured long-term learning state per user."""

    def upsert_memory(
        self,
        db: Session,
        *,
        user_id: int,
        memory_type: str,
        memory_key: str,
        memory_value: str,
        subject: Optional[str] = None,
        topic: Optional[str] = None,
        confidence: float = 0.7,
        source_ref: Optional[str] = None,
    ) -> LearnerMemoryItem:
        clean_key = memory_key.strip()[:180]
        existing = db.scalar(
            select(LearnerMemoryItem).where(
                LearnerMemoryItem.user_id == user_id,
                LearnerMemoryItem.memory_key == clean_key,
            )
        )
        if existing is None:
            item = LearnerMemoryItem(
                user_id=user_id,
                memory_type=memory_type,
                subject=subject,
                topic=topic,
                memory_key=clean_key,
                memory_value=memory_value.strip()[:2000],
                confidence=round(min(1.0, max(0.0, confidence)), 3),
                source_ref=source_ref,
            )
            db.add(item)
            db.flush()
            return item

        existing.memory_type = memory_type
        existing.memory_value = memory_value.strip()[:2000]
        if subject is not None:
            existing.subject = subject
        if topic is not None:
            existing.topic = topic
        existing.confidence = round(min(1.0, max(0.0, confidence)), 3)
        if source_ref is not None:
            existing.source_ref = source_ref
        db.flush()
        return existing

    def list_memories(
        self,
        db: Session,
        *,
        user_id: int,
        memory_type: Optional[str] = None,
        topic: Optional[str] = None,
        limit: int = 50,
    ) -> List[LearnerMemoryItem]:
        stmt = select(LearnerMemoryItem).where(LearnerMemoryItem.user_id == user_id)
        if memory_type:
            stmt = stmt.where(LearnerMemoryItem.memory_type == memory_type)
        if topic:
            stmt = stmt.where(LearnerMemoryItem.topic.ilike(f"%{topic}%"))
        return list(db.scalars(stmt.order_by(LearnerMemoryItem.updated_at.desc()).limit(limit)).all())

    def update_memory(
        self,
        db: Session,
        *,
        user_id: int,
        memory_id: int,
        memory_value: str,
        confidence: Optional[float] = None,
    ) -> Optional[LearnerMemoryItem]:
        item = db.scalar(
            select(LearnerMemoryItem).where(
                LearnerMemoryItem.id == memory_id,
                LearnerMemoryItem.user_id == user_id,
            )
        )
        if item is None:
            return None
        item.memory_value = memory_value.strip()[:2000]
        if confidence is not None:
            item.confidence = round(min(1.0, max(0.0, confidence)), 3)
        db.commit()
        db.refresh(item)
        return item

    def delete_memory(self, db: Session, *, user_id: int, memory_id: int) -> bool:
        item = db.scalar(
            select(LearnerMemoryItem).where(
                LearnerMemoryItem.id == memory_id,
                LearnerMemoryItem.user_id == user_id,
            )
        )
        if item is None:
            return False
        db.delete(item)
        db.commit()
        return True

    def clear_all_user_memory(self, db: Session, *, user_id: int) -> int:
        res = db.execute(delete(LearnerMemoryItem).where(LearnerMemoryItem.user_id == user_id))
        db.commit()
        return int(res.rowcount or 0)

    def build_resume_prompt(self, db: Session, *, user_id: int, language: str) -> Optional[str]:
        """Build an honest cross-session resume suggestion ONLY from genuinely stored records."""
        recent_tm = db.scalar(
            select(TopicMastery)
            .where(TopicMastery.user_id == user_id)
            .order_by(TopicMastery.updated_at.desc())
        )
        active_mc = db.scalar(
            select(MisconceptionRecord)
            .where(MisconceptionRecord.user_id == user_id, MisconceptionRecord.status == "active")
            .order_by(MisconceptionRecord.last_observed_at.desc())
        )

        if active_mc is not None:
            if language == "te":
                return f"గతంలో మీరు '{active_mc.topic}' లో ఒక పొరపాటును ({active_mc.category}) పరిశీలించారు. దాన్ని మళ్లీ సులభంగా సాధన చేద్దామా?"
            if language == "hi":
                return f"पिछली बार आपने '{active_mc.topic}' में एक सामान्य भ्रम ({active_mc.category}) देखा था। क्या हम उसे फिर से सरल उदाहरण से दोहराएं?"
            return f"I see you previously practised {active_mc.topic} and hit a {active_mc.category.replace('_', ' ')} step. Would you like to revise it with a fresh example or move to the next concept?"

        if recent_tm is not None and recent_tm.attempt_count > 0:
            pct = round(recent_tm.estimated_mastery * 100)
            if language == "te":
                return f"మీరు ఇటీవల '{recent_tm.topic}' ({pct}% అంచనా ప్రావీణ్యం) అభ్యసించారు. కొనసాగిద్దామా లేక తదుపరి అంశానికి వెళ్దామా?"
            if language == "hi":
                return f"आपने हाल ही में '{recent_tm.topic}' ({pct}% अनुमानित दक्षता) का अभ्यास किया है। क्या आप इसे जारी रखना या अगला विषय सीखना चाहते हैं?"
            return f"I see that you previously practised {recent_tm.topic} (estimated mastery {pct}%, {recent_tm.knowledge_level.replace('_', ' ')}). Would you like to continue practising or explore the next concept?"

        recent_lesson_mem = db.scalar(
            select(LearnerMemoryItem)
            .where(LearnerMemoryItem.user_id == user_id, LearnerMemoryItem.memory_type == "lesson_progress")
            .order_by(LearnerMemoryItem.updated_at.desc())
        )
        if recent_lesson_mem is not None and recent_lesson_mem.topic:
            if language == "te":
                return f"గత సెషన్‌లో మీరు '{recent_lesson_mem.topic}' నేర్చుకున్నారు. కొనసాగిద్దామా?"
            if language == "hi":
                return f"पिछले सत्र में आपने '{recent_lesson_mem.topic}' पढ़ा था। क्या इसे आगे बढ़ाएं?"
            return f"Last session you explored {recent_lesson_mem.topic}. Would you like to continue or test your understanding?"

        return None


learning_memory = LearningMemory()
