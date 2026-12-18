# Contributing to LearnEase AI

Thank you for contributing to LearnEase AI!

## Engineering Principles
1. **No Fabricated Claims or Data**: Never generate fake analytics, fake pilot scores, or pretend deterministic fallback outputs came from a live AI model.
2. **Accessibility First**: All UI controls must support keyboard navigation, visible focus states, semantic labels, high-contrast tokens, and reduced-motion preferences.
3. **Privacy & Consent**: Maintain per-user document ownership checks and explicit student consent for teacher visibility. Never commit `.env`, API keys, private student records, or personal textbooks.
4. **Update the Feature Register**: Every implemented feature must have tests and an accurate status in `docs/FEATURE_REGISTER.md`.

## Development Workflow
1. Create a branch from `main`.
2. Make focused, modular changes keeping business logic in `backend/app/services/` and UI views clean.
3. Run tests before submitting:
   - `backend\.venv\Scripts\python.exe -m pytest backend\tests -v`
   - `npm --prefix frontend test`
   - `npm --prefix frontend run build`
4. Open a pull request describing tests run, limitations, and updated documentation.
