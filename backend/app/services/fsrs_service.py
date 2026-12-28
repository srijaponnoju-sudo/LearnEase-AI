"""FSRS (Free Spaced Repetition Scheduler) memory-stability & forgetting-curve engine for Stage 5."""

from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from typing import Dict


def compute_retrievability(elapsed_days: float, stability_days: float) -> float:
    """Power-law FSRS forgetting curve: R(t, S) = (1 + t / (9 * S)) ^ -1."""
    t = max(0.0, float(elapsed_days))
    s = max(0.5, float(stability_days))
    return round(min(1.0, max(0.0, (1.0 + t / (9.0 * s)) ** -1.0)), 4)


def derive_stability_and_difficulty(
    *,
    last_reviewed_at: datetime | None,
    next_revision_at: datetime | None,
    difficulty_level: int,
    accuracy_score: float,
    attempt_count: int,
) -> tuple[float, float]:
    """Derive current FSRS stability (days) and difficulty (1..10) from TopicMastery fields."""
    if last_reviewed_at and next_revision_at:
        lr = last_reviewed_at if last_reviewed_at.tzinfo else last_reviewed_at.replace(tzinfo=timezone.utc)
        nr = next_revision_at if next_revision_at.tzinfo else next_revision_at.replace(tzinfo=timezone.utc)
        span = max(0.5, (nr - lr).total_seconds() / 86400.0)
    else:
        span = max(1.0, float(attempt_count) * 1.5)

    # Map difficulty_level (1..5) and accuracy into FSRS difficulty (1.0..10.0)
    base_diff = 2.0 + (max(1, min(5, difficulty_level)) - 1) * 1.5
    acc_adj = (0.75 - max(0.0, min(1.0, accuracy_score))) * 3.0
    difficulty = round(min(10.0, max(1.0, base_diff + acc_adj)), 2)
    return round(span, 2), difficulty


def schedule_fsrs_review(
    *,
    current_stability: float,
    current_difficulty: float,
    elapsed_days: float,
    rating: int,
    target_retention: float = 0.90,
) -> Dict[str, object]:
    """
    Update FSRS stability & difficulty after a learner review.
    rating: 1=Again, 2=Hard, 3=Good, 4=Easy.
    """
    r = max(1, min(4, int(rating)))
    s = max(0.5, float(current_stability))
    d = min(10.0, max(1.0, float(current_difficulty)))

    retrievability = compute_retrievability(elapsed_days, s)
    new_difficulty = round(min(10.0, max(1.0, d - 0.65 * (r - 3))), 2)

    if r == 1:
        new_stability = round(max(0.5, s * 0.35), 2)
        interval_days = 1
    else:
        hard_penalty = 0.72 if r == 2 else 1.0
        easy_bonus = 1.45 if r == 4 else 1.0
        gain = 1.0 + 0.25 * (11.0 - new_difficulty) * (s ** -0.22) * (math.exp(0.85 * (1.0 - retrievability)) - 0.65)
        gain = max(1.15 if r >= 3 else 1.0, gain)
        new_stability = round(min(180.0, max(1.0, s * gain * hard_penalty * easy_bonus)), 2)
        factor = 9.0 * (1.0 / max(0.7, min(0.97, target_retention)) - 1.0)
        interval_days = max(1, min(90, int(round(new_stability * factor))))

    now = datetime.now(timezone.utc)
    next_rev = now + timedelta(days=interval_days)
    return {
        "rating": r,
        "retrievability": retrievability,
        "stability_days": new_stability,
        "difficulty": new_difficulty,
        "interval_days": interval_days,
        "next_revision_at": next_rev,
    }
