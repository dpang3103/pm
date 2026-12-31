# Project Management MVP

A Kanban board with an AI assistant. Runs locally in Docker.

## Setup

Put your OpenRouter key in `.env` in the project root:

```
OPENROUTER_API_KEY=your-key
```

## Run

- Mac and Linux: `scripts/start.sh` and `scripts/stop.sh`
- Windows: `scripts/start.ps1` and `scripts/stop.ps1`

Open http://localhost:8000 and sign in with `user` / `password`. The board is kept in the `pm-data` Docker volume.

## Test

In `backend/`:

```
uv run pytest
uv run --env-file ../.env pytest -m live   # calls OpenRouter
```

In `frontend/`, after `npm install` and `npx playwright install chromium`:

```
npm run lint
npm run test:unit
npm run test:e2e
```
