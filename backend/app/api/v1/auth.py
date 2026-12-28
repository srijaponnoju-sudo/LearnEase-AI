"""Authentication and account lifecycle endpoints (/api/v1/auth, /api/v1/users)."""

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.rate_limit import limiter
from app.core.security import create_token, decode_token
from app.db.session import get_db
from app.models.models import User
from app.schemas.auth import (
    ForgotPasswordRequest,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserSummary,
)
from app.services.auth_service import (
    authenticate_user,
    delete_personal_account,
    register_user,
    request_password_reset,
    reset_password_with_code,
)


router = APIRouter(tags=["auth"])


def _to_user_summary(user: User) -> UserSummary:
    profile = user.learner_profile
    return UserSummary(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        onboarding_completed=bool(profile.onboarding_completed) if profile else False,
        preferred_language=profile.preferred_language if profile else "te",
        created_at=user.created_at,
    )


@router.post("/auth/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("20/minute")
def register(request: Request, payload: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user, access, refresh = register_user(db, payload)
    return TokenResponse(access_token=access, refresh_token=refresh, user=_to_user_summary(user))


@router.post("/auth/login", response_model=TokenResponse)
@limiter.limit("30/minute")
def login(request: Request, payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user, access, refresh = authenticate_user(db, payload.email, payload.password)
    return TokenResponse(access_token=access, refresh_token=refresh, user=_to_user_summary(user))


@router.post("/auth/refresh", response_model=TokenResponse)
def refresh_tokens(payload: RefreshRequest, db: Session = Depends(get_db)) -> TokenResponse:
    try:
        decoded = decode_token(payload.refresh_token)
    except jwt.PyJWTError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token.") from exc

    if decoded.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type.")

    user = db.get(User, int(decoded["sub"]))
    if user is None or user.is_deleted or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not active.")
    if int(decoded.get("tv", 1)) != int(user.token_version):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired. Please sign in again.")

    access = create_token(str(user.id), user.role, "access", token_version=user.token_version)
    new_refresh = create_token(str(user.id), user.role, "refresh", token_version=user.token_version)
    return TokenResponse(access_token=access, refresh_token=new_refresh, user=_to_user_summary(user))


@router.post("/auth/forgot-password")
@limiter.limit("5/minute")
def forgot_password(
    request: Request,
    payload: ForgotPasswordRequest,
    db: Session = Depends(get_db),
) -> dict:
    request_password_reset(db, payload.email)
    return {
        "status": "ok",
        "message": "If that email is registered, a 6-digit reset code has been sent (valid for 10 minutes).",
    }


@router.post("/auth/reset-password")
@limiter.limit("10/minute")
def reset_password(
    request: Request,
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
) -> dict:
    reset_password_with_code(
        db,
        email=payload.email,
        code=payload.code,
        new_password=payload.new_password,
    )
    return {
        "status": "ok",
        "message": "Password updated. All previous sessions have been signed out; please sign in with your new password.",
    }


@router.get("/users/me", response_model=UserSummary)
def get_me(current_user: User = Depends(get_current_user)) -> UserSummary:
    return _to_user_summary(current_user)


@router.delete("/users/me", status_code=status.HTTP_200_OK)
def delete_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    delete_personal_account(db, current_user)
    return {"status": "deleted", "message": "Personal account and identifiers have been removed."}
