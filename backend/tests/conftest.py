"""Shared pytest fixtures using an isolated temporary SQLite database."""

import os
from pathlib import Path
from typing import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

# Configure test environment before importing app modules
import shutil

TEST_DB_PATH = Path(__file__).resolve().parent / "test_learnease.db"
TEST_STORAGE_PATH = Path(__file__).resolve().parent / "test_storage"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["STORAGE_DIR"] = str(TEST_STORAGE_PATH)
os.environ["GEMINI_API_KEY"] = ""
os.environ["GROQ_API_KEY"] = ""

from app.core.deps import get_db  # noqa: E402
from app.db.session import Base  # noqa: E402
from app.main import app  # noqa: E402


test_engine = create_engine(
    f"sqlite:///{TEST_DB_PATH.as_posix()}",
    connect_args={"check_same_thread": False},
    future=True,
)


@event.listens_for(test_engine, "connect")
def _sqlite_fk(dbapi_conn, _rec):
    cur = dbapi_conn.cursor()
    cur.execute("PRAGMA foreign_keys=ON")
    cur.close()


TestingSessionLocal = sessionmaker(bind=test_engine, autoflush=False, autocommit=False, expire_on_commit=False)


@pytest.fixture(scope="session", autouse=True)
def setup_test_db() -> Generator[None, None, None]:
    from app.db.session import engine as app_engine

    if TEST_DB_PATH.exists():
        try:
            TEST_DB_PATH.unlink()
        except PermissionError:
            pass
    if TEST_STORAGE_PATH.exists():
        shutil.rmtree(TEST_STORAGE_PATH, ignore_errors=True)
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()
    app_engine.dispose()
    if TEST_DB_PATH.exists():
        try:
            TEST_DB_PATH.unlink()
        except PermissionError:
            pass
    if TEST_STORAGE_PATH.exists():
        shutil.rmtree(TEST_STORAGE_PATH, ignore_errors=True)


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    def _override_get_db() -> Generator[Session, None, None]:
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    from app.core.rate_limit import limiter
    from app.db import session as db_sess_module

    limiter.reset()
    app.dependency_overrides[db_sess_module.get_db] = _override_get_db
    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as tc:
        yield tc
    app.dependency_overrides.clear()


def register_and_login(client: TestClient, email: str, role: str = "student", name: str = "Test Learner") -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": name, "password": "StrongPassword123", "role": role},
    )
    assert res.status_code == 201, res.text
    data = res.json()
    return {"headers": {"Authorization": f"Bearer {data['access_token']}"}, "user": data["user"]}
