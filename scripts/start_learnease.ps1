# Start LearnEase AI locally on Windows (Backend port 8000 + Frontend port 5173)
param(
    [switch]$OpenBrowser
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$BackendDir = Join-Path $RepoRoot "backend"
$FrontendDir = Join-Path $RepoRoot "frontend"
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"
$VenvUvicorn = Join-Path $BackendDir ".venv\Scripts\uvicorn.exe"
$VenvAlembic = Join-Path $BackendDir ".venv\Scripts\alembic.exe"
$ViteBin = Join-Path $FrontendDir "node_modules\.bin\vite.cmd"
$EnvFile = Join-Path $RepoRoot ".env"
$EnvExample = Join-Path $RepoRoot ".env.example"

if (-not (Test-Path $EnvFile) -and (Test-Path $EnvExample)) {
    Copy-Item $EnvExample $EnvFile
    Write-Host "Created .env from .env.example (Deterministic Development Mode by default)." -ForegroundColor Cyan
}

if (-not (Test-Path $VenvPython) -or -not (Test-Path $VenvUvicorn)) {
    Write-Host "First-time setup: creating Python virtual environment in backend\.venv..." -ForegroundColor Cyan
    python -m venv (Join-Path $BackendDir ".venv")
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Failed to create Python virtual environment. Please install Python 3.10+ and retry."
        exit 1
    }
    & $VenvPython -m pip install -r (Join-Path $BackendDir "requirements.txt")
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Failed to install backend dependencies from backend\requirements.txt."
        exit 1
    }
}

if (-not (Test-Path $ViteBin)) {
    Write-Host "First-time setup: installing frontend dependencies in frontend\node_modules..." -ForegroundColor Cyan
    npm --prefix $FrontendDir install
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Failed to install frontend dependencies."
        exit 1
    }
}

Write-Host "Applying Alembic database migrations..." -ForegroundColor Cyan
Push-Location $BackendDir
try {
    & $VenvAlembic upgrade head
    if ($LASTEXITCODE -ne 0) {
        throw "Alembic migration failed with exit code $LASTEXITCODE"
    }
}
finally {
    Pop-Location
}

function Test-PortListening {
    param([int]$Port)
    $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    return $null -ne $conn
}

if (Test-PortListening -Port 8000) {
    Write-Host "Port 8000 is already listening (reusing existing backend)." -ForegroundColor Yellow
}
else {
    Write-Host "Starting LearnEase AI Backend on http://127.0.0.1:8000 ..." -ForegroundColor Green
    Start-Process powershell -ArgumentList @(
        "-NoExit",
        "-Command",
        "Set-Location '$BackendDir'; .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000"
    )
}

if (Test-PortListening -Port 5173) {
    Write-Host "Port 5173 is already listening (reusing existing frontend)." -ForegroundColor Yellow
}
else {
    Write-Host "Starting LearnEase AI Frontend on http://localhost:5173 ..." -ForegroundColor Green
    Start-Process powershell -ArgumentList @(
        "-NoExit",
        "-Command",
        "Set-Location '$FrontendDir'; npm run dev"
    )
}

Write-Host "Waiting for backend (/health) and frontend (/) to become ready..." -ForegroundColor Cyan
$backendReady = $false
$frontendReady = $false
for ($i = 0; $i -lt 30; $i++) {
    if (-not $backendReady) {
        try {
            $resp = Invoke-RestMethod -Uri "http://127.0.0.1:8000/health" -TimeoutSec 2
            if ($resp.status -eq "ok") {
                $backendReady = $true
            }
        }
        catch { }
    }
    if (-not $frontendReady) {
        try {
            $fe = Invoke-WebRequest -Uri "http://localhost:5173" -UseBasicParsing -TimeoutSec 2
            if ($fe.StatusCode -eq 200) {
                $frontendReady = $true
            }
        }
        catch { }
    }
    if ($backendReady -and $frontendReady) {
        break
    }
    Start-Sleep -Seconds 1
}

if ($backendReady) {
    Write-Host "Backend ready : http://127.0.0.1:8000/health  (Docs: http://127.0.0.1:8000/docs)" -ForegroundColor Green
}
else {
    Write-Warning "Backend did not respond on http://127.0.0.1:8000/health within 30s. Check the backend terminal window."
}

if ($frontendReady) {
    Write-Host "Frontend ready: http://localhost:5173" -ForegroundColor Green
}
else {
    Write-Warning "Frontend did not respond on http://localhost:5173 within 30s. Check the frontend terminal window."
}

if ($OpenBrowser -and $frontendReady) {
    Start-Process "http://localhost:5173"
}
