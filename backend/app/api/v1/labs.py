"""Stage 9 API routes: Coding Lab, Science Lab, and Exam & Career Preparation."""

from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.models import User
from app.services.labs_service import (
    CODING_CHALLENGES,
    EXAM_CAREER_TRACKS,
    SCIENCE_EXPERIMENTS,
    build_mock_exam,
    grade_mock_exam,
    run_coding_challenge,
    simulate_science,
)

router = APIRouter(tags=["stage9-labs-career"])


class CodingRunRequest(BaseModel):
    code: str = Field(min_length=1, max_length=4000)
    challenge_id: str | None = None


class ScienceSimulateRequest(BaseModel):
    experiment_id: str
    params: Dict[str, float] = {}


class MockExamSubmitRequest(BaseModel):
    track_id: str
    answers: Dict[str, str]


@router.get("/labs/coding/challenges")
def list_coding_challenges(current_user: User = Depends(get_current_user)) -> list:
    return [
        {k: v for k, v in c.items() if k != "test_harness"}
        for c in CODING_CHALLENGES
    ]


@router.post("/labs/coding/run")
def execute_coding_lab(
    payload: CodingRunRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    return run_coding_challenge(
        db,
        user_id=current_user.id,
        code=payload.code,
        challenge_id=payload.challenge_id,
    )


@router.get("/labs/science/experiments")
def list_science_experiments(current_user: User = Depends(get_current_user)) -> list:
    return SCIENCE_EXPERIMENTS


@router.post("/labs/science/simulate")
def run_science_simulation(
    payload: ScienceSimulateRequest,
    current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    try:
        return simulate_science(payload.experiment_id, payload.params)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.get("/labs/exam-prep/tracks")
def list_exam_career_tracks(current_user: User = Depends(get_current_user)) -> list:
    return EXAM_CAREER_TRACKS


@router.get("/labs/exam-prep/mock-exam")
def get_mock_exam(
    track_id: str = "ssc_cbse_10",
    current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    try:
        return build_mock_exam(track_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/labs/exam-prep/submit-mock")
def submit_mock_exam(
    payload: MockExamSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    try:
        return grade_mock_exam(
            db,
            user_id=current_user.id,
            track_id=payload.track_id,
            answers=payload.answers,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
