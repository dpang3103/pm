import os
import sqlite3
from collections.abc import Callable, Generator
from contextlib import closing, contextmanager
from pathlib import Path

from app.models import Board

DATABASE_PATH = Path(
    os.environ.get("DATABASE_PATH", Path(__file__).parents[1] / "data" / "pm.db")
)
SEED = (Path(__file__).parent / "seed.json").read_text()

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS boards (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
    data TEXT NOT NULL
);
"""


@contextmanager
def connect() -> Generator[sqlite3.Connection]:
    """Open a connection that commits on success and rolls back on error."""
    with closing(sqlite3.connect(DATABASE_PATH)) as connection, connection:
        connection.execute("PRAGMA foreign_keys = ON")
        yield connection


def init_db() -> None:
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    with connect() as connection:
        connection.executescript(SCHEMA)


def update_board(username: str, change: Callable[[Board], Board]) -> Board:
    """Apply a change to the user's board in one transaction, seeding it if new."""
    with connect() as connection:
        connection.execute("BEGIN IMMEDIATE")
        connection.execute(
            "INSERT OR IGNORE INTO users (username) VALUES (?)", (username,)
        )
        (user_id,) = connection.execute(
            "SELECT id FROM users WHERE username = ?", (username,)
        ).fetchone()
        connection.execute(
            "INSERT OR IGNORE INTO boards (user_id, data) VALUES (?, ?)",
            (user_id, SEED),
        )
        (data,) = connection.execute(
            "SELECT data FROM boards WHERE user_id = ?", (user_id,)
        ).fetchone()
        board = change(Board.model_validate_json(data))
        connection.execute(
            "UPDATE boards SET data = ? WHERE user_id = ?",
            (board.model_dump_json(), user_id),
        )
        return board


def get_board(username: str) -> Board:
    return update_board(username, lambda board: board)
