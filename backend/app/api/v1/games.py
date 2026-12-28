"""Games, puzzles, gamification, analytics, and offline sync endpoints."""

import json
from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.models import (
    AssessmentAttempt,
    BadgeAward,
    DailyMission,
    Document,
    GameSession,
    GeneratedResource,
    MisconceptionRecord,
    StudyPlanTask,
    TeachBackAttempt,
    TopicMastery,
    GamificationWallet,
    LearnerProfile,
    User,
    XpTransaction,
)
from app.schemas.learning import GameSubmitRequest, LeaderboardOptInRequest, OfflineSyncBatchRequest
from app.services.engagement_service import (
    BADGE_CATALOG,
    COSMETIC_SHOP,
    LEVEL_THRESHOLDS,
    ensure_wallet_and_missions,
    unlock_cosmetic_item,
)
from app.services.game_engine import (
    GAME_CATALOGUE,
    generate_puzzle_or_riddle,
    get_game_challenge,
    submit_game_result,
)
from app.services.offline_sync import process_offline_sync_batch


router = APIRouter(tags=["games-gamification-analytics-offline"])


@router.get("/games/catalogue")
def list_games(current_user: User = Depends(get_current_user)) -> list:
    return GAME_CATALOGUE


@router.get("/games/{game_id}/challenge")
def fetch_game_challenge(
    game_id: str, difficulty: str = "beginner", current_user: User = Depends(get_current_user)
) -> dict:
    return get_game_challenge(game_id, difficulty)


@router.post("/games/puzzle-generate")
async def generate_ai_puzzle(
    subject: str = "Mathematics",
    topic: str = "Linear Equations",
    language: str = "en",
    difficulty: str = "beginner",
    question_type: str = "riddle",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return await generate_puzzle_or_riddle(
        db,
        owner_id=current_user.id,
        subject=subject,
        topic=topic,
        language=language,
        difficulty=difficulty,
        question_type=question_type,
    )


@router.post("/games/submit")
def submit_game(
    payload: GameSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return submit_game_result(db, user_id=current_user.id, payload=payload)


@router.get("/gamification/summary")
def get_gamification_summary(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    wallet = ensure_wallet_and_missions(db, current_user.id)
    db.commit()
    today_str = datetime.now(timezone.utc).date().isoformat()
    missions = db.scalars(
        select(DailyMission).where(
            DailyMission.user_id == current_user.id, DailyMission.mission_date == today_str
        )
    ).all()
    badges = db.scalars(select(BadgeAward).where(BadgeAward.user_id == current_user.id)).all()
    recent_xp = db.scalars(
        select(XpTransaction)
        .where(XpTransaction.user_id == current_user.id)
        .order_by(XpTransaction.created_at.desc())
        .limit(10)
    ).all()
    next_threshold = next((t for t in LEVEL_THRESHOLDS if t > wallet.xp), LEVEL_THRESHOLDS[-1])
    return {
        "xp": wallet.xp,
        "level": wallet.level,
        "next_level_xp": next_threshold,
        "coins": wallet.coins,
        "coins_note": "Virtual learning coins unlock cosmetic themes, avatars, and game hints only (no monetary value).",
        "current_streak": wallet.current_streak,
        "longest_streak": wallet.longest_streak,
        "unlocked_items": json.loads(wallet.unlocked_items_json or "[]"),
        "shop": COSMETIC_SHOP,
        "badges": [
            {"code": b.badge_code, "title": b.title, "description": b.description, "awarded_at": b.awarded_at.isoformat()}
            for b in badges
        ],
        "available_badges": [{"code": k, **v} for k, v in BADGE_CATALOG.items()],
        "daily_missions": [
            {
                "code": m.mission_code,
                "title": m.title,
                "progress_count": m.progress_count,
                "target_count": m.target_count,
                "xp_reward": m.xp_reward,
                "completed": m.completed,
            }
            for m in missions
        ],
        "recent_xp": [
            {"xp": x.amount_xp, "coins": x.amount_coins, "reason": x.reason, "created_at": x.created_at.isoformat()}
            for x in recent_xp
        ],
    }


@router.post("/gamification/shop/{item_id}/unlock")
def unlock_shop_item(
    item_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    wallet = unlock_cosmetic_item(db, user_id=current_user.id, item_id=item_id)
    return {
        "coins": wallet.coins,
        "unlocked_items": json.loads(wallet.unlocked_items_json or "[]"),
    }


@router.get("/gamification/leaderboard")
def get_opt_in_leaderboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Opt-in weekly leaderboard showing nicknames only, ranked by consistency + XP."""
    profiles = db.scalars(
        select(LearnerProfile).where(LearnerProfile.leaderboard_opt_in.is_(True))
    ).all()
    entries = []
    for prof in profiles:
        wallet = db.scalar(select(GamificationWallet).where(GamificationWallet.user_id == prof.user_id))
        xp = wallet.xp if wallet else 0
        streak = wallet.current_streak if wallet else 0
        score = xp + streak * 20
        entries.append(
            {
                "nickname": prof.leaderboard_nickname or f"Learner-{prof.user_id}",
                "xp": xp,
                "streak": streak,
                "improvement_score": score,
                "is_you": prof.user_id == current_user.id,
            }
        )
    entries.sort(key=lambda e: e["improvement_score"], reverse=True)
    my_prof = current_user.learner_profile
    return {
        "opted_in": bool(my_prof and my_prof.leaderboard_opt_in),
        "my_nickname": my_prof.leaderboard_nickname if my_prof else None,
        "entries": entries[:20],
    }


@router.patch("/gamification/leaderboard-opt-in")
def update_leaderboard_opt_in(
    payload: LeaderboardOptInRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    prof = current_user.learner_profile
    if prof is None:
        prof = LearnerProfile(user_id=current_user.id)
        db.add(prof)
    prof.leaderboard_opt_in = payload.opt_in
    if payload.nickname and payload.nickname.strip():
        prof.leaderboard_nickname = payload.nickname.strip()[:60]
    db.commit()
    return {
        "opted_in": prof.leaderboard_opt_in,
        "nickname": prof.leaderboard_nickname,
    }


@router.get("/analytics/overview")
def get_analytics_overview(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    """Strictly derived from actual database records — zero fabricated learner statistics."""
    masteries = db.scalars(select(TopicMastery).where(TopicMastery.user_id == current_user.id)).all()
    attempts = db.scalars(
        select(AssessmentAttempt)
        .where(AssessmentAttempt.user_id == current_user.id)
        .order_by(AssessmentAttempt.submitted_at)
    ).all()
    teach_backs = db.scalars(select(TeachBackAttempt).where(TeachBackAttempt.user_id == current_user.id)).all()
    games = db.scalars(select(GameSession).where(GameSession.user_id == current_user.id)).all()
    misconceptions = db.scalars(select(MisconceptionRecord).where(MisconceptionRecord.user_id == current_user.id)).all()
    saved_resources = db.scalars(
        select(GeneratedResource).where(GeneratedResource.user_id == current_user.id).order_by(GeneratedResource.created_at.desc()).limit(5)
    ).all()
    docs = db.scalars(
        select(Document).where(Document.owner_id == current_user.id, Document.is_deleted.is_(False)).order_by(Document.created_at.desc())
    ).all()
    tasks = db.scalars(select(StudyPlanTask).where(StudyPlanTask.user_id == current_user.id)).all()
    pending_tasks = len([t for t in tasks if t.status != "completed"])
    completed_lessons = len([t for t in tasks if t.status == "completed"])

    avg_mastery = round(sum(m.estimated_mastery for m in masteries) / len(masteries), 3) if masteries else 0.0
    weak_areas = [m.topic for m in masteries if m.estimated_mastery < 0.60]
    strong_areas = [m.topic for m in masteries if m.estimated_mastery >= 0.75]
    resolved_misconceptions = len([m for m in misconceptions if m.status == "resolved"])

    # Subject-wise progress aggregation from real TopicMastery records
    subject_buckets: dict[str, list[float]] = {}
    for m in masteries:
        subject_buckets.setdefault(m.subject, []).append(m.estimated_mastery)
    subject_progress = [
        {
            "subject": subj,
            "avg_mastery_pct": round((sum(vals) / len(vals)) * 100.0, 1),
            "topic_count": len(vals),
        }
        for subj, vals in subject_buckets.items()
    ]

    return {
        "is_empty": len(attempts) == 0 and len(teach_backs) == 0 and len(games) == 0 and len(docs) == 0,
        "summary": {
            "documents_uploaded": len(docs),
            "assessments_completed": len(attempts),
            "teach_backs_completed": len(teach_backs),
            "games_completed": len(games),
            "pending_study_tasks": pending_tasks,
            "lessons_completed": completed_lessons,
            "misconceptions_resolved": resolved_misconceptions,
            "active_misconceptions": len(misconceptions) - resolved_misconceptions,
            "average_estimated_mastery": avg_mastery,
            "weak_areas": weak_areas,
            "strong_areas": strong_areas,
        },
        "subject_progress": subject_progress,
        "recent_assessments": [
            {
                "id": a.id,
                "subject": a.subject,
                "topic": a.topic,
                "score": a.score,
                "max_score": a.max_score,
                "submitted_at": a.submitted_at.isoformat(),
            }
            for a in reversed(attempts[-5:])
        ],
        "recent_resources": [
            {
                "id": r.id,
                "title": r.title,
                "resource_type": r.resource_type,
                "created_at": r.created_at.isoformat(),
            }
            for r in saved_resources
        ],
        "quiz_trend": [
            {
                "label": f"{a.topic[:14]} ({a.submitted_at.strftime('%m/%d')})",
                "score_pct": round((a.score / max(1.0, a.max_score)) * 100.0, 1),
            }
            for a in attempts[-10:]
        ],
        "topic_mastery_chart": [
            {
                "topic": m.topic,
                "subject": m.subject,
                "mastery_pct": round(m.estimated_mastery * 100.0, 1),
                "accuracy_pct": round(m.accuracy_score * 100.0, 1),
                "shuhari": m.shuhari_stage.upper(),
            }
            for m in masteries
        ],
        "methodology_note": "All counts, subject breakdowns, and charts reflect actual persisted database records.",
    }


@router.get("/analytics/pilot-comparison")
def get_pilot_pre_post_comparison(
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    """Compare real persisted Pre-Test (diagnostic) vs Post-Test (practice/quiz/post_test) scores per topic."""
    attempts = db.scalars(
        select(AssessmentAttempt)
        .where(AssessmentAttempt.user_id == current_user.id)
        .order_by(AssessmentAttempt.submitted_at.asc())
    ).all()

    by_topic: dict[str, dict] = {}
    for a in attempts:
        pct = round((a.score / max(1.0, a.max_score)) * 100.0, 1)
        bucket = by_topic.setdefault(a.topic, {"topic": a.topic, "subject": a.subject, "pre": [], "post": []})
        if a.assessment_type == "diagnostic":
            bucket["pre"].append(pct)
        else:
            bucket["post"].append(pct)

    comparisons = []
    for entry in by_topic.values():
        if entry["pre"] and entry["post"]:
            pre_pct = round(entry["pre"][0], 1)
            post_pct = round(entry["post"][-1], 1)
            comparisons.append(
                {
                    "topic": entry["topic"],
                    "subject": entry["subject"],
                    "pre_test_pct": pre_pct,
                    "post_test_pct": post_pct,
                    "gain_pct": round(post_pct - pre_pct, 1),
                    "attempts_count": len(entry["pre"]) + len(entry["post"]),
                }
            )

    avg_gain = round(sum(c["gain_pct"] for c in comparisons) / len(comparisons), 1) if comparisons else 0.0
    return {
        "has_pilot_data": len(comparisons) > 0,
        "average_gain_pct": avg_gain,
        "comparisons": comparisons,
        "note": (
            "Computed strictly from your persisted diagnostic (pre-test) and practice/quiz (post-test) attempts."
            if comparisons
            else "No paired pre-test (diagnostic) and post-test (practice/quiz) attempts recorded yet."
        ),
    }


@router.get("/offline/packs")
def get_offline_download_packs(
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    """Package learner's saved documents, pages, flashcards, and offline quiz bank into a portable JSON pack."""
    docs = db.scalars(
        select(Document).where(Document.owner_id == current_user.id, Document.is_deleted.is_(False))
    ).all()
    from app.models.models import DocumentPage, Flashcard
    from app.services.sample_content import DIAGNOSTIC_BANK

    packs = []
    for d in docs:
        pages = db.scalars(
            select(DocumentPage).where(DocumentPage.document_id == d.id).order_by(DocumentPage.page_number)
        ).all()
        packs.append(
            {
                "pack_id": f"doc-{d.id}",
                "document_id": d.id,
                "title": d.title,
                "subject": d.subject,
                "is_sample_demo": d.is_sample_demo,
                "pages": [
                    {"page_number": p.page_number, "chapter_title": p.chapter_title, "text": p.cleaned_text}
                    for p in pages
                ],
                "offline_quizzes": DIAGNOSTIC_BANK,
            }
        )

    cards = db.scalars(select(Flashcard).where(Flashcard.user_id == current_user.id)).all()
    return {
        "packs": packs,
        "flashcards": [
            {"id": c.id, "topic": c.topic, "front": c.front, "back": c.back, "source_page": c.source_page}
            for c in cards
        ],
        "offline_notice": "Downloaded lessons, flashcards, and quiz packs work offline. Live GenAI tutor generation requires internet connectivity.",
    }


@router.post("/offline/sync")
def sync_offline_events(
    payload: OfflineSyncBatchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return process_offline_sync_batch(db, user_id=current_user.id, events=payload.events)
