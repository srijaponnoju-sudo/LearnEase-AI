# API Documentation (`/api/v1`)

Interactive OpenAPI documentation is available at `http://localhost:8000/docs` when the backend runs.

## Route Groups
- **Auth & Users**: `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `GET /api/v1/users/me`, `DELETE /api/v1/users/me`
- **Profile & Accessibility**: `GET /api/v1/profile`, `PUT /api/v1/profile/onboarding`, `GET /api/v1/accessibility`, `PATCH /api/v1/accessibility`
- **Documents & Library**: `GET /api/v1/documents/ocr-capabilities`, `POST /api/v1/documents/demo-seed`, `POST /api/v1/documents/upload`, `GET /api/v1/documents`, `GET /api/v1/documents/{id}/pages`, `PATCH /api/v1/documents/{id}/pages/{page}`, `DELETE /api/v1/documents/{id}`, `POST /api/v1/library/transform`, `GET /api/v1/library/resources`, `GET /api/v1/library/flashcards`
- **AI Tutor**: `GET /api/v1/tutor/status`, `POST /api/v1/tutor/ask`, `GET /api/v1/tutor/sessions`
- **Adaptive Learning & Evaluation**: `GET /api/v1/assessments/diagnostic`, `GET /api/v1/assessments/practice-bank`, `POST /api/v1/assessments/submit`, `POST /api/v1/assessments/evaluate-descriptive`, `POST /api/v1/learning/teach-back`, `GET /api/v1/learning/teach-back/history`, `GET /api/v1/mastery`, `GET /api/v1/learning/knowledge-graph`, `GET /api/v1/learning/misconceptions`, `PATCH /api/v1/learning/misconceptions/{id}/resolve`, `GET /api/v1/recommendations`, `GET /api/v1/revision/due`, `GET /api/v1/learning/study-plan`, `POST /api/v1/learning/study-plan/generate`, `POST /api/v1/learning/study-plan/reschedule`, `PATCH /api/v1/learning/study-plan/{id}/complete`, `POST /api/v1/learning/hansei`, `PATCH /api/v1/learning/kanban`
- **Games, Gamification, Analytics & Offline**: `GET /api/v1/games/catalogue`, `GET /api/v1/games/{id}/challenge`, `POST /api/v1/games/puzzle-generate`, `POST /api/v1/games/submit`, `GET /api/v1/gamification/summary`, `POST /api/v1/gamification/shop/{item}/unlock`, `GET /api/v1/analytics/overview`, `GET /api/v1/offline/packs`, `POST /api/v1/offline/sync`
- **Teacher, Moderation & Admin**: `GET /api/v1/teachers/directory`, `POST /api/v1/teachers/consent`, `GET /api/v1/teachers/students`, `POST /api/v1/teachers/assignments`, `GET /api/v1/teachers/assignments`, `PATCH /api/v1/teachers/questions/{id}/override`, `POST /api/v1/content/report`, `GET /api/v1/admin/metrics`, `GET /api/v1/admin/reports`, `GET /api/v1/admin/users`
