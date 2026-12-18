"""Idempotent offline-first synchronization service."""

import json
from typing import Any, Dict, List

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import Flashcard, GameSession, SyncEvent
from app.schemas.learning import AnswerSubmissionItem, AssessmentSubmitRequest, GameSubmitRequest
from app.services.engagement_service import award_xp_and_badges
from app.services.evaluation_service import evaluate_assessment_submission
from app.services.game_engine import submit_game_result


def process_offline_sync_batch(db: Session, *, user_id: int, events: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Process queued offline events idempotently via (user_id, client_event_id) deduplication."""
    applied = 0
    duplicates = 0
    errors: List[Dict[str, Any]] = []

    for evt in events:
        client_event_id = str(evt.get("client_event_id", "")).strip()
        event_type = str(evt.get("event_type", "")).strip()
        payload = evt.get("payload") or {}

        if not client_event_id or not event_type:
            errors.append({"client_event_id": client_event_id, "error": "Missing client_event_id or event_type"})
            continue

        existing = db.scalar(
            select(SyncEvent).where(
                SyncEvent.user_id == user_id,
                SyncEvent.client_event_id == client_event_id,
            )
        )
        if existing is not None:
            duplicates += 1
            continue

        try:
            if event_type == "offline_quiz":
                answers = [AnswerSubmissionItem(**a) for a in payload.get("answers", [])]
                if answers:
                    evaluate_assessment_submission(
                        db,
                        user_id=user_id,
                        payload=AssessmentSubmitRequest(
                            assessment_type="offline_quiz",
                            subject=payload.get("subject", "Core STEM"),
                            topic=payload.get("topic", "Offline Pack"),
                            difficulty=int(payload.get("difficulty", 1)),
                            answers=answers,
                            client_event_id=client_event_id,
                        ),
                    )
            elif event_type == "offline_game":
                submit_game_result(
                    db,
                    user_id=user_id,
                    payload=GameSubmitRequest(
                        game_id=payload.get("game_id", "quiz_arena"),
                        topic=payload.get("topic", "Offline Challenge"),
                        difficulty=payload.get("difficulty", "beginner"),
                        score=int(payload.get("score", 0)),
                        max_score=int(payload.get("max_score", 100)),
                        attempts=int(payload.get("attempts", 1)),
                        hints_used=int(payload.get("hints_used", 0)),
                        completed=bool(payload.get("completed", True)),
                        client_event_id=client_event_id,
                    ),
                )
            elif event_type == "offline_lesson_complete":
                award_xp_and_badges(
                    db,
                    user_id=user_id,
                    xp=15,
                    coins=3,
                    reason=f"Completed offline lesson pack: {payload.get('title', 'Saved Lesson')}",
                    source_type="offline_sync",
                    badge_trigger="offline_learner",
                    mission_code="learn_concept",
                    mission_increment=1,
                    client_event_id=f"sync-{client_event_id}",
                )
            elif event_type == "offline_flashcard_review":
                card_id = payload.get("flashcard_id")
                if card_id:
                    card = db.scalar(
                        select(Flashcard).where(Flashcard.id == int(card_id), Flashcard.user_id == user_id)
                    )
                    if card:
                        card.repetitions += 1
                        card.interval_days = min(30, card.interval_days * 2)
                award_xp_and_badges(
                    db,
                    user_id=user_id,
                    xp=10,
                    coins=2,
                    reason="Synced offline flashcard review",
                    source_type="offline_sync",
                    badge_trigger="offline_learner",
                    client_event_id=f"sync-{client_event_id}",
                )

            db.add(
                SyncEvent(
                    user_id=user_id,
                    client_event_id=client_event_id,
                    event_type=event_type,
                    payload_json=json.dumps(payload, ensure_ascii=False),
                    status="applied",
                )
            )
            db.commit()
            applied += 1
        except Exception as exc:  # noqa: BLE001
            db.rollback()
            errors.append({"client_event_id": client_event_id, "error": type(exc).__name__})

    return {
        "applied": applied,
        "duplicates_skipped": duplicates,
        "errors": errors,
    }
