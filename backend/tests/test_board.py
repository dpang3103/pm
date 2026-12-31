import json

import pytest
from fastapi.testclient import TestClient

from app import db
from app.main import app
from conftest import login


def test_board_requires_sign_in(client):
    assert client.get("/api/board").status_code == 401
    assert client.put("/api/board", json=json.loads(db.SEED)).status_code == 401


def test_database_is_created_and_seeded(signed_in):
    assert db.DATABASE_PATH.exists()
    response = signed_in.get("/api/board")
    assert response.status_code == 200
    assert response.json() == json.loads(db.SEED)


def test_changes_persist_across_restart(signed_in):
    board = signed_in.get("/api/board").json()
    board["columns"][0]["title"] = "Ideas"
    board["columns"][0]["cardIds"].remove("card-1")
    board["columns"][4]["cardIds"].insert(0, "card-1")
    board["cards"]["card-2"]["title"] = "Edited"
    assert signed_in.put("/api/board", json=board).json() == board

    with TestClient(app) as restarted:
        login(restarted)
        assert restarted.get("/api/board").json() == board


def card_missing_from_columns(board):
    board["columns"][0]["cardIds"].remove("card-1")


def card_in_two_columns(board):
    board["columns"][1]["cardIds"].append("card-1")


def unknown_card_listed(board):
    board["columns"][0]["cardIds"].append("nope")


def key_differs_from_id(board):
    board["cards"]["card-1"]["id"] = "other"


def column_removed(board):
    column = board["columns"].pop(1)
    board["columns"][0]["cardIds"] += column["cardIds"]


def columns_reordered(board):
    board["columns"].reverse()


@pytest.mark.parametrize(
    "corrupt",
    [
        card_missing_from_columns,
        card_in_two_columns,
        unknown_card_listed,
        key_differs_from_id,
        column_removed,
        columns_reordered,
    ],
)
def test_invalid_board_is_rejected(signed_in, corrupt):
    board = signed_in.get("/api/board").json()
    corrupt(board)
    assert signed_in.put("/api/board", json=board).status_code == 422
    assert signed_in.get("/api/board").json() == json.loads(db.SEED)


def test_users_have_separate_boards(client):
    def rename(board):
        board.columns[0].title = "Mine"
        return board

    db.update_board("alice", rename)
    assert db.get_board("alice").columns[0].title == "Mine"
    assert db.get_board("bob").columns[0].title == "Backlog"


def test_failed_change_is_rolled_back(client):
    def fail(board):
        raise RuntimeError

    with pytest.raises(RuntimeError):
        db.update_board("alice", fail)
    assert db.get_board("alice").model_dump() == json.loads(db.SEED)
