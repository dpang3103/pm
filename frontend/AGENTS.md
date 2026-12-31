# Frontend

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 and dnd-kit. A single-page Kanban board, statically exported to `out/` and served by the backend.

## Structure

- `src/app/page.tsx`: the only page; shows the login form or the board
- `src/app/layout.tsx`: fonts (Space Grotesk for display, Manrope for body) and metadata
- `src/app/globals.css`: project colors as CSS variables; use these rather than hex values
- `src/lib/kanban.ts`: `Card`, `Column` and `BoardData` types, `moveCard`, `createId`
- `src/lib/collision.ts`: works out where a dragged card will drop
- `src/lib/api.ts`: backend API calls
- `src/components/LoginForm.tsx`: sign-in form
- `src/components/KanbanBoard.tsx`: owns board state, drag and drop, the save queue and AI chat calls
- `src/components/KanbanColumn.tsx`: droppable column with editable title
- `src/components/KanbanCard.tsx`: sortable card with edit and remove
- `src/components/KanbanCardPreview.tsx`: card shown while dragging
- `src/components/CardForm.tsx`: title and details form, used for adding and editing
- `src/components/NewCardForm.tsx`: add-card button and form
- `src/components/ChatSidebar.tsx`: AI chat; messages live in memory only

## Data model

`BoardData` has an ordered `columns` array, each with ordered `cardIds`, and a `cards` map keyed by id. The board loads from the backend, and each change saves the whole board. Saves run one at a time, in order.

## Tests

- `npm run test:unit`: Vitest and Testing Library, `src/**/*.test.ts(x)`
- `npm run test:e2e`: Playwright, `tests/`; builds the site and serves it through the backend on port 8001
- `npm run lint`
