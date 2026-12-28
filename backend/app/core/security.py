"""Password hashing, JWT token management, and security helpers."""

import hashlib
import hmac
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

import bcrypt
import jwt

from app.core.config import get_settings


ALGORITHM = "HS256"


def hash_password(password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def hash_reset_code(code: str) -> str:
    """Hash a 6-digit password reset code using HMAC-SHA256 with the app secret key."""
    settings = get_settings()
    return hmac.new(settings.secret_key.encode("utf-8"), code.strip().encode("utf-8"), hashlib.sha256).hexdigest()


def verify_reset_code(code: str, code_hash: str) -> bool:
    """Constant-time verification of a 6-digit reset code against its stored HMAC hash."""
    return hmac.compare_digest(hash_reset_code(code), code_hash)


def create_token(
    subject: str,
    role: str,
    token_type: str = "access",
    expires_delta: Optional[timedelta] = None,
    token_version: int = 1,
) -> str:
    """Create a signed JWT token bound to the user's current token_version."""
    settings = get_settings()
    now = datetime.now(timezone.utc)
    if expires_delta is None:
        if token_type == "refresh":
            expires_delta = timedelta(days=settings.refresh_token_expire_days)
        else:
            expires_delta = timedelta(minutes=settings.access_token_expire_minutes)

    payload: Dict[str, Any] = {
        "sub": subject,
        "role": role,
        "type": token_type,
        "tv": token_version,
        "iat": now,
        "exp": now + expires_delta,
    }
    return jwt.encode(payload, settings.secret_key, algorithm=ALGORITHM)


def decode_token(token: str) -> Dict[str, Any]:
    """Decode and validate a JWT token, raising jwt.PyJWTError on invalid input."""
    settings = get_settings()
    return jwt.decode(token, settings.secret_key, algorithms=[ALGORITHM])
