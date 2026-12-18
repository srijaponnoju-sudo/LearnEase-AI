"""Gamification engine: XP, configurable levels, virtual coins (non-monetary cosmetics/hints), badges, missions, streaks."""

import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import (
    BadgeAward,
    DailyMission,
    GamificationWallet,
    XpTransaction,
)


LEVEL_THRESHOLDS = [0, 100, 250, 450, 700, 1050, 1500, 2050, 2700, 3500]

BADGE_CATALOG: Dict[str, Dict[str, str]] = {
    "first_lesson": {"title": "First Step", "description": "Completed your first guided lesson or document study."},
    "first_quiz": {"title": "Practice Starter", "description": "Completed your first quiz assessment."},
    "seven_day_streak": {"title": "7-Day Consistency", "description": "Learned consistently for 7 days."},
    "topic_master": {"title": "Topic Mastery", "description": "Reached >= 80% estimated mastery on a topic."},
    "improver": {"title": "Kaizen Improver", "description": "Improved score on a previously weak topic."},
    "revision_champion": {"title": "Revision Champion", "description": "Completed 5 spaced-repetition reviews."},
    "teach_back_star": {"title": "Teach-Back Star", "description": "Explained a concept clearly in your own words (>= 70%)."},
    "offline_learner": {"title": "Offline Explorer", "description": "Completed and synced an offline learning pack."},
    "puzzle_solver": {"title": "Puzzle Solver", "description": "Solved an educational game or riddle challenge."},
    "collaborator": {"title": "Helpful Learner", "description": "Shared or completed a mentor/peer learning activity."},
}

COSMETIC_SHOP = [
    {"id": "theme_ocean_calm", "name": "Calm Ocean Accent", "cost_coins": 20, "category": "theme"},
    {"id": "avatar_owl", "name": "Scholar Owl Avatar", "cost_coins": 15, "category": "avatar"},
    {"id": "avatar_lotus", "name": "Lotus Focus Avatar", "cost_coins": 15, "category": "avatar"},
    {"id": "hint_pack_3", "name": "3 Extra Game Hints", "cost_coins": 10, "category": "hint"},
]

DEFAULT_DAILY_MISSIONS = [
    ("learn_concept", "Ask 1 grounded question or study 1 chapter", 1, 20),
    ("solve_questions", "Answer 5 practice questions", 5, 30),
    ("explain_concept", "Complete 1 Teach-Back explanation", 1, 25),
    ("solve_puzzle", "Finish 1 educational game challenge", 1, 20),
]


def compute_level_from_xp(xp: int) -> int:
    lvl = 1
    for idx, threshold in enumerate(LEVEL_THRESHOLDS, start=1):
        if xp >= threshold:
            lvl = idx
    return lvl


def ensure_wallet_and_missions(db: Session, user_id: int) -> GamificationWallet:
    wallet = db.scalar(select(GamificationWallet).where(GamificationWallet.user_id == user_id))
    if wallet is None:
        wallet = GamificationWallet(user_id=user_id)
        db.add(wallet)
        db.flush()

    today_str = datetime.now(timezone.utc).date().isoformat()
    existing_missions = db.scalars(
        select(DailyMission).where(
            DailyMission.user_id == user_id, DailyMission.mission_date == today_str
        )
    ).all()
    if not existing_missions:
        for code, title, target, reward in DEFAULT_DAILY_MISSIONS:
            db.add(
                DailyMission(
                    user_id=user_id,
                    mission_date=today_str,
                    mission_code=code,
                    title=title,
                    target_count=target,
                    xp_reward=reward,
                )
            )
        db.flush()
    return wallet


def award_xp_and_badges(
    db: Session,
    *,
    user_id: int,
    xp: int,
    coins: int,
    reason: str,
    source_type: str,
    badge_trigger: Optional[str] = None,
    mission_code: Optional[str] = None,
    mission_increment: int = 1,
    client_event_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Award XP/coins idempotently, update daily streak, advance daily mission, and grant earned badges."""
    if client_event_id:
        dup = db.scalar(
            select(XpTransaction).where(
                XpTransaction.user_id == user_id,
                XpTransaction.client_event_id == client_event_id,
            )
        )
        if dup is not None:
            return {"xp_awarded": 0, "duplicate_ignored": True}

    wallet = ensure_wallet_and_missions(db, user_id)
    today = datetime.now(timezone.utc).date()
    today_str = today.isoformat()

    if wallet.last_activity_date != today_str:
        if wallet.last_activity_date:
            prev_date = datetime.fromisoformat(wallet.last_activity_date).date()
            if (today - prev_date).days == 1:
                wallet.current_streak += 1
            else:
                wallet.current_streak = 1
        else:
            wallet.current_streak = 1
        wallet.longest_streak = max(wallet.longest_streak, wallet.current_streak)
        wallet.last_activity_date = today_str

    wallet.xp += max(0, xp)
    wallet.coins += max(0, coins)
    wallet.level = compute_level_from_xp(wallet.xp)

    db.add(
        XpTransaction(
            user_id=user_id,
            amount_xp=xp,
            amount_coins=coins,
            reason=reason,
            source_type=source_type,
            client_event_id=client_event_id,
        )
    )

    new_badges: List[str] = []
    triggers = [badge_trigger] if badge_trigger else []
    if wallet.current_streak >= 7:
        triggers.append("seven_day_streak")

    for b_code in triggers:
        if b_code in BADGE_CATALOG:
            exists = db.scalar(
                select(BadgeAward).where(
                    BadgeAward.user_id == user_id, BadgeAward.badge_code == b_code
                )
            )
            if exists is None:
                info = BADGE_CATALOG[b_code]
                db.add(
                    BadgeAward(
                        user_id=user_id,
                        badge_code=b_code,
                        title=info["title"],
                        description=info["description"],
                    )
                )
                new_badges.append(b_code)

    if mission_code:
        mission = db.scalar(
            select(DailyMission).where(
                DailyMission.user_id == user_id,
                DailyMission.mission_date == today_str,
                DailyMission.mission_code == mission_code,
            )
        )
        if mission and not mission.completed:
            mission.progress_count = min(mission.target_count, mission.progress_count + mission_increment)
            if mission.progress_count >= mission.target_count:
                mission.completed = True
                wallet.xp += mission.xp_reward
                wallet.level = compute_level_from_xp(wallet.xp)

    db.flush()
    return {"xp_awarded": xp, "new_badges": new_badges, "level": wallet.level}


def unlock_cosmetic_item(db: Session, *, user_id: int, item_id: str) -> GamificationWallet:
    wallet = ensure_wallet_and_missions(db, user_id)
    item = next((i for i in COSMETIC_SHOP if i["id"] == item_id), None)
    if item is None:
        raise HTTPException(status_code=404, detail="Shop item not found.")

    unlocked: List[str] = json.loads(wallet.unlocked_items_json or "[]")
    if item_id in unlocked:
        return wallet
    if wallet.coins < item["cost_coins"]:
        raise HTTPException(status_code=400, detail="Insufficient virtual coins earned from learning.")

    wallet.coins -= item["cost_coins"]
    unlocked.append(item_id)
    wallet.unlocked_items_json = json.dumps(unlocked)
    db.commit()
    db.refresh(wallet)
    return wallet
