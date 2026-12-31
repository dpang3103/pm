# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

Read the `AGENTS.md` in `backend/`, `frontend/` or `scripts/` before changing code there: each has a file map and that part's environment variables, test setup or container details. `docs/DATABASE.md` covers the schema and board validation rules.

## Commands

Run the whole app with `scripts/start.sh` (rebuilds the image, serves http://localhost:8000) and stop it with `scripts/stop.sh`.

Before finishing a change, run `scripts/check.sh`: all lint, format, type and test checks except the live AI tests.

In `backend/`:

```
uv run ruff check --fix && uv run ruff format      # fix lint and formatting
uv run ty check
uv run pytest                                      # offline; excludes live tests
uv run pytest tests/test_board.py -k <name>        # single test
uv run --env-file ../.env pytest -m live           # calls OpenRouter; run after changing app/ai.py
```

In `frontend/`:

```
npm run lint
npm run test:unit
npm run test:unit -- src/lib/kanban.test.ts -t "<name>"      # single unit test
npm run test:e2e                                             # rebuilds the site; port 8001 must be free
npm run test:e2e -- tests/kanban.spec.ts -g "<name>"         # single e2e test
```

To run without Docker, use `npm run build` in `frontend/`, then `uv run --env-file ../.env uvicorn app.main:app --reload` in `backend/`. The backend serves `frontend/out`, so rebuild after each frontend change. `npm run dev` serves the UI alone: it has no proxy to `/api`, so sign-in fails there.

## Architecture

One FastAPI process serves both `/api/*` and the statically exported Next.js site, so the frontend is client-side only: no server components that fetch, route handlers or middleware.

**The board is one JSON document everywhere.** The same `{columns, cards}` shape is the TypeScript `BoardData` (`frontend/src/lib/kanban.ts`), the Pydantic `Board` (`backend/app/models.py`), the `boards.data` column in SQLite, and the context given to the AI. A shape change touches all of these plus `backend/app/seed.json`, which the e2e tests also use to reset the board. Existing databases have no migrations.

**All database access goes through `db.update_board(username, change)`**, which seeds, reads, changes and writes the board in one transaction. `get_board` is the same call with an identity change.

**Manual edits** update React state immediately, then `KanbanBoard.updateBoard` queues a `PUT` of the whole board. Route new board edits through `updateBoard` so they keep the save order and the error recovery.

**AI edits** (`POST /api/chat`) come back from the model as a list of create, edit and move operations, never a whole board. `ai.apply` runs them against the latest saved board, all or nothing, and the response carries the updated board. The frontend waits for its save queue before sending and locks the board until the reply arrives, so the two write paths cannot overwrite each other. The missing delete and rename operations are a product decision. A new operation needs a model in the `Answer` union, a case in `apply`, and a line in `PROMPT`.

The session signing secret is generated at startup, so every backend restart, including `--reload`, signs users out.
