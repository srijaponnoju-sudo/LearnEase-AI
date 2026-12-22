"""Run Playwright browser E2E tests against an isolated temp SQLite backend and Vite dev server."""

import os
import socket
import subprocess
import sys
import time
from pathlib import Path

import httpx


ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
FRONTEND = ROOT / "frontend"
E2E_DB = BACKEND / "e2e_tmp.db"
UVICORN = BACKEND / ".venv" / "Scripts" / "uvicorn.exe"


def _wait_http(url: str, timeout_s: float = 25.0) -> bool:
    deadline = time.time() + timeout_s
    client = httpx.Client(trust_env=False, timeout=2.0)
    try:
        while time.time() < deadline:
            try:
                r = client.get(url)
                if r.status_code < 500:
                    return True
            except Exception:
                time.sleep(0.5)
        return False
    finally:
        client.close()


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def main() -> int:
    if E2E_DB.exists():
        E2E_DB.unlink()

    back_port = _free_port()
    front_port = _free_port()

    back_env = os.environ.copy()
    back_env["DATABASE_URL"] = f"sqlite:///{E2E_DB.as_posix()}"
    back_env["ALLOWED_ORIGINS"] = f"http://localhost:{front_port},http://127.0.0.1:{front_port}"
    back_env["GEMINI_API_KEY"] = ""
    back_env["GROQ_API_KEY"] = ""
    back_env["OPENAI_COMPATIBLE_API_KEY"] = ""
    back_env["LOCAL_LLM_BASE_URL"] = ""

    front_env = os.environ.copy()
    front_env["VITE_API_PROXY_TARGET"] = f"http://127.0.0.1:{back_port}"
    front_env["PLAYWRIGHT_BASE_URL"] = f"http://127.0.0.1:{front_port}"

    backend_log = ROOT / "backend" / "e2e_backend.log"
    vite_log = ROOT / "backend" / "e2e_vite.log"
    back_fh = backend_log.open("w", encoding="utf-8")
    vite_fh = vite_log.open("w", encoding="utf-8")

    backend_proc = subprocess.Popen(
        [str(UVICORN), "app.main:app", "--host", "127.0.0.1", "--port", str(back_port)],
        cwd=str(BACKEND),
        env=back_env,
        stdout=back_fh,
        stderr=subprocess.STDOUT,
    )
    vite_proc = subprocess.Popen(
        ["cmd.exe", "/c", "npm", "run", "dev", "--", "--host", "127.0.0.1", "--port", str(front_port)],
        cwd=str(FRONTEND),
        env=front_env,
        stdout=vite_fh,
        stderr=subprocess.STDOUT,
    )

    try:
        if not _wait_http(f"http://127.0.0.1:{back_port}/health", 25):
            print("ERROR: E2E backend did not start. Poll:", backend_proc.poll())
            return 1
        if not _wait_http(f"http://127.0.0.1:{front_port}/", 25):
            print("ERROR: E2E Vite frontend did not start. Poll:", vite_proc.poll())
            return 1

        pw = subprocess.run(
            ["cmd.exe", "/c", "npx", "playwright", "test"],
            cwd=str(FRONTEND),
            env=front_env,
            check=False,
        )
        if pw.returncode != 0 and backend_log.exists():
            back_fh.flush()
            print("--- E2E BACKEND LOG TAIL ---")
            print("\n".join(backend_log.read_text(encoding="utf-8", errors="ignore").splitlines()[-40:]))
        return pw.returncode
    finally:
        for p in (vite_proc, backend_proc):
            p.terminate()
            try:
                p.wait(timeout=5)
            except subprocess.TimeoutExpired:
                p.kill()
        back_fh.close()
        vite_fh.close()
        for f in (E2E_DB, backend_log, vite_log):
            if f.exists():
                try:
                    f.unlink()
                except PermissionError:
                    pass


if __name__ == "__main__":
    sys.exit(main())
