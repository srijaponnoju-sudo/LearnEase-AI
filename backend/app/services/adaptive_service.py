"""Adaptive learning engine: configurable mastery scoring, dynamic difficulty, SM-2 forgetting predictor, study planner, Kaizen, Hansei, Shuhari, Kanban."""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import (
    AssessmentAttempt,
    LearningReflection,
    MisconceptionRecord,
    StudyPlanTask,
    TopicMastery,
)
from app.services.knowledge_graph import CURRICULUM_GRAPH, get_next_topics, get_prerequisites


# Transparent, configurable experimental mastery weights (normalized sum = 1.0)
MASTERY_WEIGHTS = {
    "accuracy": 0.35,
    "explanation": 0.25,
    "retention": 0.20,
    "application": 0.10,
    "consistency": 0.10,
}


def compute_mastery_confidence(tm: TopicMastery) -> float:
    """Compute [0.0, 1.0] confidence in the topic mastery estimate based on evidence volume & diversity."""
    attempt_signal = min(1.0, tm.attempt_count / 6.0)
    explanation_signal = 0.2 if tm.explanation_score > 0 else 0.0
    application_signal = 0.15 if tm.application_score > 0 else 0.0
    return round(min(1.0, 0.65 * attempt_signal + explanation_signal + application_signal), 4)


def derive_topic_knowledge_level(tm: TopicMastery) -> str:
    """Estimate demonstrated topic-specific level independently of onboarding preference."""
    if tm.attempt_count == 0 and tm.explanation_score <= 0:
        return "start_from_zero"
    if tm.estimated_mastery >= 0.88 and tm.attempt_count >= 5 and tm.explanation_score >= 0.75:
        return "expert"
    if tm.estimated_mastery >= 0.75 and tm.attempt_count >= 3:
        return "advanced"
    if tm.estimated_mastery >= 0.45 and tm.attempt_count >= 2:
        return "intermediate"
    if tm.estimated_mastery >= 0.18:
        return "beginner"
    return "start_from_zero"


def build_mastery_evidence_summary(tm: TopicMastery) -> str:
    """Human-readable explanation of why this topic level/difficulty is recommended."""
    return (
        f"Based on {tm.attempt_count} assessed question(s) ({tm.correct_count} correct), "
        f"Teach-Back explanation score {tm.explanation_score:.0%}, "
        f"retention {tm.retention_score:.0%}, and confidence {tm.mastery_confidence:.0%}."
    )


def compute_mastery_estimate(tm: TopicMastery) -> float:
    """Compute normalized [0.0, 1.0] mastery estimate using transparent weighted components."""
    raw = (
        MASTERY_WEIGHTS["accuracy"] * min(max(tm.accuracy_score, 0.0), 1.0)
        + MASTERY_WEIGHTS["explanation"] * min(max(tm.explanation_score, 0.0), 1.0)
        + MASTERY_WEIGHTS["retention"] * min(max(tm.retention_score, 0.0), 1.0)
        + MASTERY_WEIGHTS["application"] * min(max(tm.application_score, 0.0), 1.0)
        + MASTERY_WEIGHTS["consistency"] * min(max(tm.consistency_score, 0.0), 1.0)
    )
    # Require repeated attempts before claiming high mastery
    confidence_dampener = min(1.0, (tm.attempt_count + (1 if tm.explanation_score > 0 else 0)) / 3.0)
    return round(min(1.0, max(0.0, raw * (0.45 + 0.55 * confidence_dampener))), 4)


def compute_shuhari_stage(tm: TopicMastery) -> str:
    """Enforce demonstrated performance thresholds before progressing Shu -> Ha -> Ri."""
    if tm.estimated_mastery >= 0.82 and tm.attempt_count >= 4 and tm.explanation_score >= 0.65:
        return "ri"
    if tm.estimated_mastery >= 0.55 and tm.attempt_count >= 2:
        return "ha"
    return "shu"


def compute_next_difficulty(current_difficulty: int, recent_accuracy: float) -> int:
    """Rule-based dynamic difficulty adaptation without punishing mistakes."""
    if recent_accuracy >= 0.80:
        return min(5, current_difficulty + 1)
    if recent_accuracy < 0.55:
        return max(1, current_difficulty - 1)
    return current_difficulty


def compute_next_revision_days(mastery: float, attempt_count: int, recent_accuracy: float) -> int:
    """FSRS-backed spaced-repetition interval predictor (days until next review)."""
    from app.services.fsrs_service import schedule_fsrs_review

    if recent_accuracy < 0.55:
        rating = 1
    elif recent_accuracy < 0.72:
        rating = 2
    elif recent_accuracy >= 0.90 and mastery >= 0.75:
        rating = 4
    else:
        rating = 3

    cur_stability = max(1.0, float(attempt_count) * (1.2 + mastery * 2.0))
    cur_difficulty = max(1.0, min(10.0, 7.0 - mastery * 4.5))
    res = schedule_fsrs_review(
        current_stability=cur_stability,
        current_difficulty=cur_difficulty,
        elapsed_days=1.0,
        rating=rating,
    )
    return int(res["interval_days"])


def get_or_create_topic_mastery(db: Session, *, user_id: int, subject: str, topic: str) -> TopicMastery:
    tm = db.scalar(
        select(TopicMastery).where(
            TopicMastery.user_id == user_id,
            TopicMastery.subject == subject,
            TopicMastery.topic == topic,
        )
    )
    if tm is None:
        tm = TopicMastery(user_id=user_id, subject=subject, topic=topic)
        db.add(tm)
        db.flush()
    return tm


def update_mastery_from_assessment(
    db: Session,
    *,
    user_id: int,
    subject: str,
    topic: str,
    correct_delta: int,
    incorrect_delta: int,
    score_ratio: float,
    difficulty_used: int,
) -> TopicMastery:
    tm = get_or_create_topic_mastery(db, user_id=user_id, subject=subject, topic=topic)
    tm.attempt_count += correct_delta + incorrect_delta
    tm.correct_count += correct_delta
    tm.incorrect_count += incorrect_delta

    cumulative_acc = tm.correct_count / max(1, tm.attempt_count)
    # Blend cumulative accuracy with recent performance
    tm.accuracy_score = round(0.5 * cumulative_acc + 0.5 * score_ratio, 4)
    if difficulty_used >= 3:
        tm.application_score = round(max(tm.application_score, score_ratio), 4)
    tm.retention_score = round(min(1.0, 0.4 * tm.retention_score + 0.6 * score_ratio), 4)
    tm.consistency_score = round(min(1.0, tm.attempt_count / 5.0), 4)

    tm.difficulty_level = compute_next_difficulty(tm.difficulty_level, score_ratio)
    tm.estimated_mastery = compute_mastery_estimate(tm)
    tm.mastery_confidence = compute_mastery_confidence(tm)
    tm.knowledge_level = derive_topic_knowledge_level(tm)
    tm.evidence_summary = build_mastery_evidence_summary(tm)
    tm.shuhari_stage = compute_shuhari_stage(tm)

    now = datetime.now(timezone.utc)
    tm.last_assessed_at = now
    tm.last_reviewed_at = now
    days = compute_next_revision_days(tm.estimated_mastery, tm.attempt_count, score_ratio)
    tm.next_revision_at = now + timedelta(days=days)

    if tm.estimated_mastery >= 0.80 and tm.attempt_count >= 3:
        tm.kanban_status = "mastered"
    elif score_ratio < 0.70:
        tm.kanban_status = "practising"
    else:
        tm.kanban_status = "learning"

    db.flush()
    return tm


def generate_learning_recommendations(db: Session, user_id: int) -> List[Dict[str, Any]]:
    """Build actionable recommendations from topic mastery, misconceptions, prerequisites, and forgetting schedule."""
    masteries = db.scalars(select(TopicMastery).where(TopicMastery.user_id == user_id)).all()
    active_misconceptions = db.scalars(
        select(MisconceptionRecord).where(
            MisconceptionRecord.user_id == user_id, MisconceptionRecord.status == "active"
        )
    ).all()

    recs: List[Dict[str, Any]] = []
    now = datetime.now(timezone.utc)

    for m in active_misconceptions[:3]:
        recs.append(
            {
                "priority": 1,
                "type": "remediate_misconception",
                "topic": m.topic,
                "subject": m.subject,
                "title": f"Resolve misconception in {m.topic}",
                "reason": f"Observed {m.category}: {m.recommended_intervention}",
                "action_route": "/practice",
            }
        )

    mastery_by_topic = {tm.topic: tm for tm in masteries}

    for tm in sorted(masteries, key=lambda t: t.estimated_mastery):
        if tm.estimated_mastery < 0.55:
            prereqs = get_prerequisites(tm.topic)
            weak_prereqs = [
                p for p in prereqs if p not in mastery_by_topic or mastery_by_topic[p].estimated_mastery < 0.60
            ]
            if weak_prereqs:
                recs.append(
                    {
                        "priority": 2,
                        "type": "prerequisite_gap",
                        "topic": weak_prereqs[0],
                        "subject": tm.subject,
                        "title": f"Strengthen prerequisite: {weak_prereqs[0]}",
                        "reason": f"Needed before mastering {tm.topic} (current mastery {tm.estimated_mastery:.0%}).",
                        "action_route": "/tutor",
                    }
                )
            else:
                recs.append(
                    {
                        "priority": 2,
                        "type": "targeted_practice",
                        "topic": tm.topic,
                        "subject": tm.subject,
                        "title": f"Practice {tm.topic} at level {tm.difficulty_level}",
                        "reason": f"Current estimated mastery is {tm.estimated_mastery:.0%}.",
                        "action_route": "/practice",
                    }
                )
        elif tm.next_revision_at is not None:
            next_rev = tm.next_revision_at
            if next_rev.tzinfo is None:
                next_rev = next_rev.replace(tzinfo=timezone.utc)
            if next_rev <= now:
                recs.append(
                    {
                        "priority": 3,
                        "type": "spaced_revision",
                        "topic": tm.topic,
                        "subject": tm.subject,
                        "title": f"Spaced repetition review due: {tm.topic}",
                        "reason": "Scheduled by Forgetting Predictor to reinforce long-term retention.",
                        "action_route": "/revision",
                    }
                )
        elif tm.explanation_score < 0.5:
            recs.append(
                {
                    "priority": 3,
                    "type": "teach_back",
                    "topic": tm.topic,
                    "subject": tm.subject,
                    "title": f"Verify understanding via Teach-Back: {tm.topic}",
                    "reason": "Quiz accuracy is good, but explaining in your own words checks deep understanding.",
                    "action_route": "/practice",
                }
            )
        else:
            for nxt in get_next_topics(tm.topic):
                if nxt not in mastery_by_topic:
                    recs.append(
                        {
                            "priority": 4,
                            "type": "advance_path",
                            "topic": nxt,
                            "subject": tm.subject,
                            "title": f"Ready for next topic: {nxt}",
                            "reason": f"Prerequisite {tm.topic} is progressing well ({tm.estimated_mastery:.0%}).",
                            "action_route": "/tutor",
                        }
                    )
                    break

    if not recs:
        from app.models.models import LearnerProfile

        prof = db.scalar(select(LearnerProfile).where(LearnerProfile.user_id == user_id))
        goal_label = prof.subject_goal if prof else "your chosen subjects"
        recs.append(
            {
                "priority": 1,
                "type": "diagnostic_start",
                "topic": goal_label,
                "subject": goal_label,
                "title": f"Begin practicing or ask AI Tutor about {goal_label}",
                "reason": "No recorded attempts yet — complete one practice check or ask a question so recommendations adapt to you.",
                "action_route": "/practice",
            }
        )

    return recs[:8]


def generate_smart_study_plan(
    db: Session,
    *,
    user_id: int,
    subject: str,
    exam_date: Optional[str],
    daily_minutes: int,
) -> List[StudyPlanTask]:
    """Generate a realistic 7-day study plan respecting daily available minutes and weak topics."""
    masteries = db.scalars(select(TopicMastery).where(TopicMastery.user_id == user_id)).all()
    today = datetime.now(timezone.utc).date()

    candidate_topics: List[Tuple[str, str, str, int, str]] = []
    for tm in sorted(masteries, key=lambda t: t.estimated_mastery):
        ttype = "revision" if tm.estimated_mastery >= 0.60 else "practice"
        candidate_topics.append(
            (
                tm.subject,
                tm.topic,
                ttype,
                min(daily_minutes, 25 if ttype == "practice" else 15),
                f"Mastery estimate {tm.estimated_mastery:.0%} ({tm.shuhari_stage.upper()} stage)",
            )
        )

    if not candidate_topics:
        for node_id, attrs in list(CURRICULUM_GRAPH.nodes(data=True))[:6]:
            if subject.lower() in ("all", "general", "") or attrs["subject"].lower() == subject.lower():
                candidate_topics.append(
                    (
                        attrs["subject"],
                        node_id,
                        "learn",
                        min(daily_minutes, 25),
                        f"Foundation topic from {attrs['chapter']}",
                    )
                )

    if not candidate_topics:
        candidate_topics.append(
            (
                subject or "General",
                subject or "Core Foundations",
                "learn",
                min(daily_minutes, 30),
                f"Guided foundational session for {subject or 'your selected goal'}.",
            )
        )

    created: List[StudyPlanTask] = []
    for day_offset in range(min(7, max(1, len(candidate_topics)))):
        subj, top, ttype, mins, reason = candidate_topics[day_offset % len(candidate_topics)]
        task = StudyPlanTask(
            user_id=user_id,
            subject=subj,
            topic=top,
            task_type=ttype,
            scheduled_date=(today + timedelta(days=day_offset)).isoformat(),
            estimated_minutes=mins,
            priority=day_offset + 1,
            status="pending",
            reason=reason,
        )
        db.add(task)
        created.append(task)

    db.commit()
    for t in created:
        db.refresh(t)
    return created


def reschedule_missed_tasks(db: Session, user_id: int) -> List[StudyPlanTask]:
    """Shift overdue pending tasks realistically into upcoming days without overloading one day."""
    today = datetime.now(timezone.utc).date()
    pending = db.scalars(
        select(StudyPlanTask)
        .where(StudyPlanTask.user_id == user_id, StudyPlanTask.status == "pending")
        .order_by(StudyPlanTask.scheduled_date)
    ).all()

    offset = 0
    for task in pending:
        if task.scheduled_date < today.isoformat():
            task.scheduled_date = (today + timedelta(days=offset)).isoformat()
            task.status = "rescheduled"
            task.reason = (task.reason + " (Rescheduled realistically)").strip()
            offset += 1
    db.commit()
    return pending


def classify_hansei_reflection(
    *,
    understood_text: str,
    confused_text: str,
    difficulty_text: str,
    self_explain_text: str,
) -> str:
    """Classify a Hansei reflection honestly based on explicit confusion and self-explanation signals."""
    confused_len = len(confused_text.strip())
    diff_len = len(difficulty_text.strip())
    understood_len = len(understood_text.strip())
    explain_len = len(self_explain_text.strip())

    if confused_len > 25 and understood_len < 20:
        return "confused"
    if confused_len > 15 or diff_len > 30:
        return "needs_revision"
    if understood_len >= 20 and explain_len >= 25:
        return "understood"
    return "partially_understood"


def get_kaizen_daily_summary(db: Session, user_id: int) -> Dict[str, Any]:
    """Kaizen AI: identify recent weakness and propose one small achievable micro-target."""
    masteries = db.scalars(
        select(TopicMastery).where(TopicMastery.user_id == user_id).order_by(TopicMastery.estimated_mastery)
    ).all()
    attempts = db.scalars(
        select(AssessmentAttempt)
        .where(AssessmentAttempt.user_id == user_id)
        .order_by(AssessmentAttempt.submitted_at.desc())
        .limit(10)
    ).all()
    reflections = db.scalars(
        select(LearningReflection)
        .where(LearningReflection.user_id == user_id)
        .order_by(LearningReflection.created_at.desc())
        .limit(5)
    ).all()

    if not masteries:
        return {
            "weakest_topic": None,
            "micro_target": "Complete 1 short diagnostic quiz or ask 1 Telugu/Hindi/English question on a sample chapter.",
            "trend_note": "Baseline starting point — small 1% daily improvements build mastery over time.",
            "recent_attempts_count": len(attempts),
            "recent_reflections": [r.classification for r in reflections],
        }

    weak = masteries[0]
    next_level = min(5, weak.difficulty_level)
    return {
        "weakest_topic": weak.topic,
        "weakest_mastery": weak.estimated_mastery,
        "micro_target": f"Solve 3 progressively structured questions on {weak.topic} (Level {next_level}) and complete a 2-sentence Teach-Back.",
        "trend_note": f"Consistency score: {weak.consistency_score:.0%} across {weak.attempt_count} attempts on {weak.topic}.",
        "recent_attempts_count": len(attempts),
        "recent_reflections": [r.classification for r in reflections],
    }
