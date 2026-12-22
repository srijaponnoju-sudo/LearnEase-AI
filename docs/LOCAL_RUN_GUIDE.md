# LearnEase AI — Windows & VS Code Local Run Guide (`LOCAL_RUN_GUIDE.md`)

This step-by-step guide is written for **Windows 10/11 + Visual Studio Code (VS Code)**.

---

## 1. Open the Project in VS Code
1. Open **VS Code**.
2. Click **File -> Open Folder...** and select:
   `C:\Users\PONNOJU SRIJA\Desktop\LearnEase-AI`
3. Open a PowerShell terminal inside VS Code using **`Ctrl + ` `** (or **Terminal -> New Terminal**).

---

## 2. One-Command Startup (Simplest Method — Tested)
From `C:\Users\PONNOJU SRIJA\Desktop\LearnEase-AI` in VS Code PowerShell, run:
```powershell
powershell -ExecutionPolicy Bypass -File scripts\start_learnease.ps1 -OpenBrowser
```
This script automatically:
- Creates `.env` from `.env.example` if missing (uses **Deterministic Development Mode** when no AI key is set).
- Runs Alembic database migrations (`alembic upgrade head`).
- Starts FastAPI on `http://127.0.0.1:8000`.
- Starts Vite on `http://localhost:5173`.
- Opens Microsoft Edge at `http://localhost:5173`.

To stop both servers anytime:
```powershell
powershell -ExecutionPolicy Bypass -File scripts\stop_learnease.ps1
```

---

## 3. Manual Two-Terminal Method (Full Control)

### Terminal 1 — Backend (FastAPI)
```powershell
Set-Location "C:\Users\PONNOJU SRIJA\Desktop\LearnEase-AI"
if (-not (Test-Path .env)) { Copy-Item .env.example .env }

# Activate virtual environment (create/install only if .venv is missing)
if (-not (Test-Path backend\.venv\Scripts\python.exe)) {
  python -m venv backend\.venv
  backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
}

Set-Location "C:\Users\PONNOJU SRIJA\Desktop\LearnEase-AI\backend"
.\.venv\Scripts\Activate.ps1
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```
- **Verify Backend Health**: Open `http://127.0.0.1:8000/health` (or `http://127.0.0.1:8000/docs`).
- **Stop Backend**: Press `Ctrl + C` in Terminal 1.

### Terminal 2 — Frontend (Vite + React)
Click **`+`** in the VS Code Terminal panel to open a second PowerShell terminal:
```powershell
Set-Location "C:\Users\PONNOJU SRIJA\Desktop\LearnEase-AI\frontend"
if (-not (Test-Path node_modules)) { npm install }
npm run dev
```
- **Open Website in Microsoft Edge**: `http://localhost:5173`
- **Stop Frontend**: Press `Ctrl + C` in Terminal 2.

---

## 4. Restarting After a Computer Restart
After rebooting Windows:
1. Open VS Code in `C:\Users\PONNOJU SRIJA\Desktop\LearnEase-AI`.
2. Run `powershell -ExecutionPolicy Bypass -File scripts\start_learnease.ps1 -OpenBrowser` (your SQLite database `backend\learnease.db`, user accounts, sessions, and documents are preserved).

---

## 5. Optional Live AI Provider Configuration
LearnEase AI works without paid keys in **Deterministic Development Mode**. To enable a live LLM later, open `.env` and set **any one** key:
- `GEMINI_API_KEY=...`
- `GROQ_API_KEY=...`
- `OPENAI_COMPATIBLE_API_KEY=...`
- `LOCAL_LLM_BASE_URL=http://127.0.0.1:11434/v1` (e.g., Ollama)

Then restart the backend and check **Settings -> AI Provider Status**.
