# Deployment Guide (Free-First & Portable)

## Option A: Local / Development Run
See `README.md` for step-by-step backend (`uvicorn`) and frontend (`vite`) instructions, or run `scripts\start_local.ps1`.

## Option B: Docker Compose
Configured in `docker-compose.yml`, `deployment/Dockerfile.backend` (includes Tesseract + `eng`, `tel`, `hin` apt packs on Linux), and `deployment/Dockerfile.frontend` (Nginx static SPA).
```powershell
Copy-Item .env.example .env
docker compose up --build
```

## Option C: Free-Tier Cloud Deployment
- **Frontend**: Deploy `frontend/` (`npm run build` -> `dist/`) to Vercel, Netlify, or Cloudflare Pages with `VITE_API_BASE_URL` pointing to the backend URL.
- **Backend + Database**: Deploy `backend/` to Render, Railway, or Fly.io with `DATABASE_URL` pointing to Supabase PostgreSQL or Neon PostgreSQL, set `SECRET_KEY`, and run `alembic upgrade head`.
