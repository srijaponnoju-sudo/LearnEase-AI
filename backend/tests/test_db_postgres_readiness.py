"""Step 6 Database & PostgreSQL Readiness Tests (Alembic round-trip + optional live PostgreSQL test)."""

import os
import subprocess
from pathlib import Path

import pytest
from sqlalchemy import create_engine, inspect, text


BACKEND_DIR = Path(__file__).resolve().parents[1]
ALEMBIC_EXE = BACKEND_DIR / ".venv" / "Scripts" / "alembic.exe"


def test_alembic_full_upgrade_downgrade_roundtrip(tmp_path):
    """Verify all migrations from initial schema through b9d7e34f1a22 upgrade and downgrade cleanly."""
    temp_db = tmp_path / "alembic_roundtrip.db"
    env = os.environ.copy()
    env["DATABASE_URL"] = f"sqlite:///{temp_db.as_posix()}"

    up1 = subprocess.run([str(ALEMBIC_EXE), "upgrade", "head"], cwd=str(BACKEND_DIR), env=env, capture_output=True, text=True)
    assert up1.returncode == 0, up1.stderr

    down = subprocess.run([str(ALEMBIC_EXE), "downgrade", "base"], cwd=str(BACKEND_DIR), env=env, capture_output=True, text=True)
    assert down.returncode == 0, down.stderr

    up2 = subprocess.run([str(ALEMBIC_EXE), "upgrade", "head"], cwd=str(BACKEND_DIR), env=env, capture_output=True, text=True)
    assert up2.returncode == 0, up2.stderr

    eng = create_engine(f"sqlite:///{temp_db.as_posix()}")
    tables = set(inspect(eng).get_table_names())
    eng.dispose()
    assert {"users", "learner_profiles", "documents", "topic_mastery", "learner_memory_items", "agent_action_logs"}.issubset(tables)


@pytest.mark.skipif(
    not os.getenv("POSTGRES_TEST_URL"),
    reason="PostgreSQL live server test requires POSTGRES_TEST_URL (no local psql instance configured).",
)
def test_optional_live_postgresql_migrations():
    pg_url = os.environ["POSTGRES_TEST_URL"]
    env = os.environ.copy()
    env["DATABASE_URL"] = pg_url
    up = subprocess.run([str(ALEMBIC_EXE), "upgrade", "head"], cwd=str(BACKEND_DIR), env=env, capture_output=True, text=True)
    assert up.returncode == 0, up.stderr
    eng = create_engine(pg_url)
    with eng.connect() as conn:
        assert conn.execute(text("SELECT 1")).scalar() == 1
    eng.dispose()
