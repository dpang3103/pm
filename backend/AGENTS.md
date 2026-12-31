# Backend

FastAPI app, managed with uv. Serves the API under `/api` and the static frontend at `/`.

- `app/main.py`: routes, session sign-in, static files
- `app/models.py`: board models and consistency checks
- `app/db.py`: SQLite access; see `docs/DATABASE.md`
- `app/seed.json`: starting board for a new user
- `app/ai.py`: OpenRouter call, prompt, and the create, edit and move operations
- `tests/`: pytest

Environment variables:

- `OPENROUTER_API_KEY`: required for chat
- `STATIC_DIR`: frontend directory, default `frontend/out`
- `DATABASE_PATH`: default `backend/data/pm.db`

Checks: `uv run ruff check`, `uv run ruff format --check` and `uv run ty check`.

Tests: `uv run pytest` runs offline. `uv run --env-file ../.env pytest -m live` calls OpenRouter.
