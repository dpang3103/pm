# Project Management MVP: plan

## Context

The project started from a frontend-only Kanban demo. The goal was a local Docker app with sign-in, a persistent board, and an AI chat sidebar that can change the board.

Status: all ten parts are built. The Windows scripts are untested.

## Decisions

| Topic | Decision |
|---|---|
| Board storage | One JSON document per board, in SQLite |
| Chat history | Browser memory only; cleared on refresh |
| AI powers | Create, edit and move cards only |
| Checkpoints | Parts 1 and 5 only |
| AI answer format | A reply plus a list of operations, never a whole board. Create and move take a position, so cards can go anywhere in a column |
| AI failure | Nothing on the board changes, and the question returns to the input for retry |
| Card editing | Missing from the demo; added in Part 7 |
| Saving | Each change saves the whole board; the last save wins |
| New user's board | Seeded with the demo's existing eight cards when first requested |
| Chat sidebar | Closed by default. When open on a narrower desktop window, columns scroll sideways |
| Sign-in | FastAPI checks the hardcoded credentials and sets a signed, HTTP-only session cookie. The signing secret is generated at startup, so a restart signs you out |
| URL | http://localhost:8000, bound to 127.0.0.1 only |
| Git | No commits or pushes unless you ask |

## API

| Route | Purpose |
|---|---|
| `GET /api/health` | Health check |
| `POST /api/login`, `POST /api/logout`, `GET /api/me` | Session |
| `GET /api/board`, `PUT /api/board` | Read or replace the signed-in user's board |
| `POST /api/chat` | Send message and history; returns reply and current board |

All other paths serve the static frontend. Board and chat routes return 401 when signed out.

## Parts

### Part 1: Plan
- [x] Replace `docs/PLAN.md` with this plan's decisions, API and checklists
- [x] Create `frontend/AGENTS.md` describing the existing code

Success: both files exist and match the code.

### Part 2: Scaffolding
- [x] `backend/`: uv project (`pyproject.toml`, `uv.lock`), `app/main.py` with `/api/health` and a static hello page that calls it
- [x] Root multi-stage `Dockerfile` using uv, plus `.dockerignore` that excludes `.env`, `node_modules` and build output
- [x] `scripts/start.sh` and `stop.sh` (Mac and Linux), `start.ps1` and `stop.ps1` (Windows). Start builds and runs the container with `--env-file .env` and a named volume for the database
- [x] Update `backend/AGENTS.md` and `scripts/AGENTS.md`

Tests: pytest for health and the static page. Success: the start script shows the hello page with the API result at `/`, and the stop script removes the container. The Windows scripts could not be run on the Mac used for development.

### Part 3: Serve the frontend
- [x] Set `output: "export"` in `frontend/next.config.ts`
- [x] Add a Node build stage to the Dockerfile; FastAPI serves the export, replacing the hello page
- [x] Point Playwright at the FastAPI-served build instead of `next dev`, on port 8001 so it can run beside the container
- [x] Stop tracking the generated `frontend/test-results/.last-run.json`

Tests: existing Vitest and Playwright suites, plus pytest for static serving. Success: the demo board works at `/` from the container.

### Part 4: Sign-in
- [x] Login, logout and me routes using Starlette's `SessionMiddleware`
- [x] `LoginForm` component; `page.tsx` shows it or the board depending on `/api/me`
- [x] Sign-out button in the board header

Tests: pytest for good and bad credentials, session and logout; Vitest for the form; Playwright for the full flow. Success: the board appears only after sign-in, survives refresh, and disappears on sign-out.

### Part 5: Database design (stop for sign-off)
- [x] Write `docs/DATABASE.md` covering the schema, seeding, and trade-offs

Approved schema:
- `users`: `id`, `username` (unique)
- `boards`: `id`, `user_id` (unique, references users), `data` (JSON text)

`data` keeps the shape of `BoardData` in `frontend/src/lib/kanban.ts`. The unique `user_id` enforces one board per user until the table is rebuilt without that constraint. No passwords are stored, since the MVP login is hardcoded.

Success: you approve the document.

### Part 6: Board API
- [x] `app/db.py` using standard-library `sqlite3`; creates the file and tables at startup, and a user's row and seeded board on first request
- [x] Pydantic board models that reject inconsistent boards: every card must be in exactly one column, and the fixed column ids cannot change
- [x] `GET` and `PUT /api/board`

Tests: pytest with a temporary database for creation, seeding, round trip, persistence across restart, invalid boards, 401s, and isolation between two users. Success: all pass and data survives a container restart.

### Part 7: Connect the frontend
- [x] `src/lib/api.ts` for API calls; `KanbanBoard` loads from the API instead of `initialData`
- [x] Save after each change, one save at a time in order, so an older save cannot overwrite a newer one. Column renames save on blur, not per keystroke
- [x] Show an error and reload the server's board if a save fails, unless a newer save is queued, since that one includes the failed change; return to sign-in on 401
- [x] Add card editing to `KanbanCard`. The form is extracted from `NewCardForm` into a shared `CardForm`
- [x] Remove demo data from the frontend; the seed now lives in `backend/app/seed.json`

Tests: Vitest with a mocked API; Playwright for add, edit, move, rename and delete, each checked after a refresh, with a separate database, one worker, and the board reset before every test. Success: every change survives refresh and container restart.

### Part 8: AI connectivity
- [x] `app/ai.py` calling OpenRouter with `openai/gpt-oss-120b` over `httpx`, with a timeout
- [x] A live "2+2" test, marked so the normal test run stays offline and free

Success: the live test returns 4 using your key. The key is never logged or sent to the browser.

### Part 9: AI board updates
- [x] `POST /api/chat` sends the board JSON, history and question
- [x] Structured output: `reply` plus a list of `create`, `edit` and `move` operations. The AI returns operations, not a whole board, so it has no way to delete cards or rename columns
- [x] Apply operations to the latest saved board after the AI responds, all or nothing, so edits made while waiting are kept
- [x] Return a clear error, leaving the board unchanged, if the call fails or the output is invalid

Tests: pytest with a mocked AI for each operation, several at once, reply only, unknown ids, malformed output and upstream failure; live tests that create, edit and move cards, and confirm a delete request removes nothing. Success: all pass and the live test changes the board.

### Part 10: Chat sidebar
- [x] `ChatSidebar` component using the project colors, with message list, input, and waiting and error states; collapsible so the board keeps its space
- [x] Wait for pending saves before sending; replace the board with the returned one. Lock board editing while the AI is working
- [x] Minimal root `README.md`: setup, start, stop, test

Tests: Vitest for the sidebar; Playwright with a mocked chat response; a manual live run. Success: asking the AI to create, edit and move cards updates the board without a refresh.

## Critical files

- Reuse: `moveCard` and types in `frontend/src/lib/kanban.ts`, the CSS variables in `globals.css`
- Change: `frontend/next.config.ts`, `playwright.config.ts`, `src/app/page.tsx`, `KanbanBoard.tsx`, `KanbanColumn.tsx`, `KanbanCard.tsx`, `NewCardForm.tsx`, and the tests
- Create: `backend/app/{main,db,models,ai}.py`, `backend/app/seed.json`, `frontend/src/lib/api.ts`, `LoginForm.tsx`, `CardForm.tsx`, `ChatSidebar.tsx`, `backend/tests/`, `Dockerfile`, `.dockerignore`, `scripts/*`, `docs/DATABASE.md`

## Verification

After each part, run `uv run pytest` in `backend/`, and `npm run lint`, `npm run test:unit` and `npm run test:e2e` in `frontend/`, then tick the boxes in `docs/PLAN.md`. After changes to the AI code, also run `uv run --env-file ../.env pytest -m live` in `backend/`; it calls OpenRouter.

At the end, from a clean container and volume: start with the script, sign in, add, edit, move and rename, ask the AI to change several cards, restart the container, confirm everything persisted, sign out, and stop.
