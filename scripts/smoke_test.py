"""Live uvicorn HTTP smoke test verifying real server boot, auth, demo seed, Telugu RAG, and games."""

import os
import subprocess
import sys
import time
from pathlib import Path

import httpx


ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
SMOKE_DB = BACKEND / "smoke_tmp.db"
UVICORN = BACKEND / ".venv" / "Scripts" / "uvicorn.exe"


def main() -> int:
    if SMOKE_DB.exists():
        SMOKE_DB.unlink()

    env = os.environ.copy()
    env["DATABASE_URL"] = f"sqlite:///{SMOKE_DB.as_posix()}"
    env["GEMINI_API_KEY"] = ""
    env["GROQ_API_KEY"] = ""

    proc = subprocess.Popen(
        [str(UVICORN), "app.main:app", "--host", "127.0.0.1", "--port", "8019"],
        cwd=str(BACKEND),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    client = httpx.Client(trust_env=False, timeout=5.0)
    try:
        # Wait up to 15s for uvicorn startup
        for _ in range(30):
            try:
                r = client.get("http://127.0.0.1:8019/health", timeout=1.0)
                if r.status_code == 200:
                    break
            except Exception:
                time.sleep(0.5)
        else:
            print("ERROR: Backend did not start in time")
            return 1

        health = client.get("http://127.0.0.1:8019/health", timeout=5.0)
        print("HEALTH:", health.status_code, health.json())

        reg = client.post(
            "http://127.0.0.1:8019/api/v1/auth/register",
            json={
                "email": "smoke_check@example.com",
                "full_name": "Smoke Tester",
                "password": "StrongPassword123",
                "role": "student",
            },
            timeout=5.0,
        )
        print("REGISTER:", reg.status_code)
        token = reg.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        seed = client.post("http://127.0.0.1:8019/api/v1/documents/demo-seed", headers=headers, timeout=5.0)
        print("DEMO_SEED:", seed.status_code, "doc_id:", seed.json()["id"])

        tutor = client.post(
            "http://127.0.0.1:8019/api/v1/tutor/ask",
            headers=headers,
            json={
                "document_id": seed.json()["id"],
                "question": "కిరణజన్య సంయోగక్రియ అంటే ఏమిటి?",
                "language": "te",
                "teaching_mode": "patient",
            },
            timeout=10.0,
        )
        tdata = tutor.json()
        print("TUTOR:", tutor.status_code, "abstained:", tdata["abstained"], "citations:", len(tdata["citations"]))

        games = client.get("http://127.0.0.1:8019/api/v1/games/catalogue", headers=headers, timeout=5.0)
        print("GAMES_COUNT:", len(games.json()))
        return 0
    finally:
        client.close()
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
        if SMOKE_DB.exists():
            try:
                SMOKE_DB.unlink()
            except PermissionError:
                pass


if __name__ == "__main__":
    sys.exit(main())
