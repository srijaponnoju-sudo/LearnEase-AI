# LearnEase AI — Deployment & Backup Guide

## 1. Containerized Deployment (PostgreSQL + Backend + Frontend)
- `docker-compose.yml`, `scripts/Dockerfile.backend`, and `scripts/Dockerfile.frontend` provide the production container setup.
- Configure secrets only in `.env` (never commit `.env` or `*.db`).
- Run Alembic migrations before starting workers:
  ```powershell
  backend\.venv\Scripts\alembic.exe -c backend\alembic.ini upgrade head
  ```

## 2. Automated Database Backups & Restore (Windows PowerShell)
Create an online-consistent SQLite backup (or `pg_dump` when `DATABASE_URL` points to PostgreSQL):
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\backup_db.ps1
```
Backups are saved under `backups/` (git-ignored) and retain the 10 most recent snapshots by default.

Restore from a snapshot:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\restore_db.ps1 -BackupFile .\backups\learnease_sqlite_YYYYMMDD_HHMMSS.db
```

## 3. Security Checklist Verified in Stage 8
- Passwords hashed with bcrypt (`passlib`), 8-char complexity enforced client & server-side.
- Password-reset OTP codes hashed before storage, 10-minute expiry, max 5 attempts, session token rotation on reset.
- Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `X-XSS-Protection`).
- Safe math AST allowlist + isolated Python subprocess sandbox with 2.0s timeout.
- Consent-gated Teacher and Parent student-progress endpoints.
