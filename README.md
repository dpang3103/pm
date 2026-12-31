# Project Management MVP

A Kanban board with an AI assistant, running on your own computer in Docker.

- Add, edit, remove and drag cards between five columns, and rename the columns
- Ask the AI to create, edit or move cards for you
- Your board is saved between restarts

## Setup

1. Install [Docker](https://docs.docker.com/get-docker/) and make sure it is running.
2. Create a file called `.env` in the project root with your [OpenRouter](https://openrouter.ai/keys) key, without quotes. Only the AI assistant uses it.

```
OPENROUTER_API_KEY=your-key
```

## Run

| | Mac and Linux | Windows (PowerShell, untested) |
|---|---|---|
| Start | `scripts/start.sh` | `scripts/start.ps1` |
| Stop | `scripts/stop.sh` | `scripts/stop.ps1` |

Open http://localhost:8000 and sign in with username `user` and password `password`.

After changing or pulling code, run the start script again to rebuild the app, then refresh the page and sign in again. Your board is kept in the `pm-data` Docker volume.

## Test

You need [uv](https://docs.astral.sh/uv/) and Node.js 24.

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

## Project layout

- `frontend/`: Next.js site
- `backend/`: FastAPI server, SQLite database and AI calls
- `scripts/`: start and stop scripts
- `docs/`: [plan](docs/PLAN.md) and [database design](docs/DATABASE.md)
