# Database

SQLite, accessed with Python's built-in `sqlite3`. The file is `/data/pm.db` in the container, on the `pm-data` Docker volume, so it survives restarts and rebuilds.

## Schema

```sql
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS boards (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
    data TEXT NOT NULL
);
```

`UNIQUE` on `boards.user_id` enforces one board per user. Supporting several boards later means rebuilding the table without that constraint.

No passwords are stored, because the MVP sign-in is hardcoded. Real accounts would add a password hash column to `users`.

## Board JSON

`boards.data` holds the whole board, in the same shape the frontend uses:

```json
{
  "columns": [
    { "id": "col-backlog", "title": "Backlog", "cardIds": ["card-1"] }
  ],
  "cards": {
    "card-1": { "id": "card-1", "title": "Align roadmap themes", "details": "Draft quarterly themes." }
  }
}
```

Array order is display order, for both columns and cards. The backend rejects a board unless:

- it has exactly the five fixed column ids, in their fixed order (titles can change)
- every card is in exactly one column, and every listed card exists
- each key in `cards` matches that card's `id`

## Creation and seeding

At startup the backend creates the file and tables if they are missing. A user's row and board are created the first time their board is requested, seeded with the demo's five columns and eight cards.

## Trade-offs

- One JSON document keeps the code small and matches what both the frontend and the AI consume.
- Each save replaces the whole board, so with the same user in two tabs, the last save wins.
- Cards cannot be queried individually in SQL without JSON functions. The MVP does not need this.
