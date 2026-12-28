"""Stage 1 tests: strict 8-char password policy, forgot-password 6-digit OTP, max 5 attempts, expiry, and session invalidation."""

from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.security import hash_reset_code
from app.models.models import PasswordResetCode, User


def test_registration_enforces_exact_8_char_password_policy(client: TestClient) -> None:
    bad_passwords = [
        "Ab1!xyz",       # 7 chars
        "Ab1!xyz90",     # 9 chars
        "ab1!xyzz",      # no uppercase
        "AB1!XYZZ",      # no lowercase
        "Abcd!xyz",      # no digit
        "Ab12xyzz",      # no symbol
    ]
    for pw in bad_passwords:
        r = client.post(
            "/api/v1/auth/register",
            json={
                "email": "badpw@example.com",
                "full_name": "Bad PW",
                "password": pw,
                "role": "student",
            },
        )
        assert r.status_code == 422, f"Expected 422 for {pw}, got {r.status_code}"

    ok = client.post(
        "/api/v1/auth/register",
        json={
            "email": "goodpw@example.com",
            "full_name": "Good PW",
            "password": "Str0ng!1",
            "role": "student",
        },
    )
    assert ok.status_code == 201


def test_forgot_password_non_enumeration_max_attempts_single_use_and_session_signout(
    client: TestClient, db_session, monkeypatch
) -> None:
    # Register user and grab initial access + refresh tokens
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "resetuser@example.com",
            "full_name": "Reset User",
            "password": "Str0ng!1",
            "role": "student",
        },
    )
    assert reg.status_code == 201
    old_access = reg.json()["access_token"]
    old_refresh = reg.json()["refresh_token"]

    # Non-enumeration: unknown email returns identical 200 OK message
    r_unknown = client.post("/api/v1/auth/forgot-password", json={"email": "nobody@example.com"})
    assert r_unknown.status_code == 200

    captured = {}

    def _fake_send(to_email: str, code: str) -> None:
        captured["email"] = to_email
        captured["code"] = code

    monkeypatch.setattr("app.services.auth_service.send_reset_email", _fake_send)

    r_known = client.post("/api/v1/auth/forgot-password", json={"email": "resetuser@example.com"})
    assert r_known.status_code == 200
    assert r_known.json()["message"] == r_unknown.json()["message"]
    assert len(captured["code"]) == 6 and captured["code"].isdigit()

    # Stored hashed, not plaintext
    user = db_session.scalar(select(User).where(User.email == "resetuser@example.com"))
    prc = db_session.scalar(
        select(PasswordResetCode)
        .where(PasswordResetCode.user_id == user.id, PasswordResetCode.used.is_(False))
        .order_by(PasswordResetCode.created_at.desc())
    )
    assert prc is not None
    assert prc.code_hash != captured["code"]
    assert prc.code_hash == hash_reset_code(captured["code"])

    # 5 wrong attempts lock the code
    for _ in range(5):
        wrong_code = "000000" if captured["code"] != "000000" else "999999"
        fail = client.post(
            "/api/v1/auth/reset-password",
            json={"email": "resetuser@example.com", "code": wrong_code, "new_password": "N3wPass!"},
        )
        assert fail.status_code == 400

    # Even the real code is now rejected because max 5 attempts was reached
    locked = client.post(
        "/api/v1/auth/reset-password",
        json={"email": "resetuser@example.com", "code": captured["code"], "new_password": "N3wPass!"},
    )
    assert locked.status_code == 400

    # Request a fresh code, test expiry check on a separate expired record, then succeed
    r_fresh = client.post("/api/v1/auth/forgot-password", json={"email": "resetuser@example.com"})
    assert r_fresh.status_code == 200
    fresh_code = captured["code"]

    ok_reset = client.post(
        "/api/v1/auth/reset-password",
        json={"email": "resetuser@example.com", "code": fresh_code, "new_password": "N3wPass!"},
    )
    assert ok_reset.status_code == 200

    # Single-use: reusing the same code fails
    reuse = client.post(
        "/api/v1/auth/reset-password",
        json={"email": "resetuser@example.com", "code": fresh_code, "new_password": "Oth3r!23"},
    )
    assert reuse.status_code == 400

    # Old access & refresh tokens are immediately signed out (401)
    assert client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {old_access}"}).status_code == 401
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": old_refresh}).status_code == 401

    # New password works
    new_login = client.post(
        "/api/v1/auth/login",
        json={"email": "resetuser@example.com", "password": "N3wPass!"},
    )
    assert new_login.status_code == 200

    # Expired code (>10 mins) is rejected
    client.post("/api/v1/auth/forgot-password", json={"email": "resetuser@example.com"})
    exp_code = captured["code"]
    rec = db_session.scalar(
        select(PasswordResetCode)
        .where(PasswordResetCode.user_id == user.id, PasswordResetCode.used.is_(False))
        .order_by(PasswordResetCode.created_at.desc())
    )
    rec.expires_at = datetime.now(timezone.utc) - timedelta(minutes=11)
    db_session.commit()

    exp_res = client.post(
        "/api/v1/auth/reset-password",
        json={"email": "resetuser@example.com", "code": exp_code, "new_password": "An0th!23"},
    )
    assert exp_res.status_code == 400
