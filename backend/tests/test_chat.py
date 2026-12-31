import json

import httpx
import pytest

from app import ai, db

SEED = json.loads(db.SEED)


@pytest.fixture
def model(monkeypatch):
    """Stand in for OpenRouter: set `content` or `status`, inspect `request`."""

    class Model:
        content = ""
        body = None
        status = 200
        request = None
        during_call = staticmethod(lambda: None)

        def answer(self, *operations, reply="Done"):
            self.content = json.dumps({"reply": reply, "operations": operations})

    model = Model()

    def post(url, *, headers, json, timeout):
        model.request = json
        model.during_call()
        return httpx.Response(
            model.status,
            json=model.body or {"choices": [{"message": {"content": model.content}}]},
            request=httpx.Request("POST", url),
        )

    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    monkeypatch.setattr(ai.httpx, "post", post)
    return model


def chat(client, message="Hello", history=()):
    return client.post("/api/chat", json={"message": message, "history": list(history)})


def column_cards(board, index):
    return board["columns"][index]["cardIds"]


def create(title="New", column="col-backlog", position=None):
    return {
        "type": "create",
        "columnId": column,
        "title": title,
        "details": "D",
        "position": position,
    }


def move(card, column, position=None):
    return {"type": "move", "cardId": card, "columnId": column, "position": position}


def test_requires_sign_in(client, model):
    assert chat(client).status_code == 401
    assert model.request is None


def test_reply_only_leaves_board_unchanged(signed_in, model):
    model.answer(reply="You have 8 cards.")
    assert chat(signed_in).json() == {"reply": "You have 8 cards.", "board": SEED}


def test_sends_board_history_and_message(signed_in, model):
    model.answer()
    history = [
        {"role": "user", "content": "Hi"},
        {"role": "assistant", "content": "Hello"},
    ]
    chat(signed_in, "What next?", history)
    system, *rest = model.request["messages"]
    assert "Align roadmap themes" in system["content"]
    assert rest == [*history, {"role": "user", "content": "What next?"}]
    assert model.request["model"] == "openai/gpt-oss-120b"
    assert model.request["response_format"]["json_schema"]["strict"] is True


def test_create(signed_in, model):
    model.answer(create("Last"), create("First", position=0))
    board = chat(signed_in).json()["board"]
    titles = [board["cards"][card_id]["title"] for card_id in column_cards(board, 0)]
    assert titles == [
        "First",
        "Align roadmap themes",
        "Gather customer signals",
        "Last",
    ]
    assert signed_in.get("/api/board").json() == board


def test_edit(signed_in, model):
    model.answer({"type": "edit", "cardId": "card-1", "title": "T", "details": "D"})
    board = chat(signed_in).json()["board"]
    assert board["cards"]["card-1"] == {"id": "card-1", "title": "T", "details": "D"}
    assert board["columns"] == SEED["columns"]


def test_move(signed_in, model):
    model.answer(
        move("card-1", "col-done"),
        move("card-3", "col-done", 0),
        move("card-5", "col-progress", 0),
    )
    board = chat(signed_in).json()["board"]
    assert column_cards(board, 0) == ["card-2"]
    assert column_cards(board, 1) == []
    assert column_cards(board, 2) == ["card-5", "card-4"]
    assert column_cards(board, 4) == ["card-3", "card-7", "card-8", "card-1"]


@pytest.mark.parametrize(
    "bad",
    [
        move("nope", "col-done"),
        move("card-1", "nope"),
        create(column="nope"),
        {"type": "edit", "cardId": "nope", "title": "T", "details": "D"},
        {"type": "delete", "cardId": "card-1"},
        create(title=" "),
        {"type": "edit", "cardId": "card-1", "title": "", "details": "D"},
    ],
)
def test_bad_operation_changes_nothing(signed_in, model, bad):
    model.answer(create(), bad)
    response = chat(signed_in)
    assert response.status_code == 502
    assert "AI assistant" in response.json()["detail"]
    assert signed_in.get("/api/board").json() == SEED


@pytest.mark.parametrize("content", ["not json", "{}", "", None])
def test_malformed_answer(signed_in, model, content):
    model.content = content
    assert chat(signed_in).status_code == 502
    assert signed_in.get("/api/board").json() == SEED


@pytest.mark.parametrize(
    "body", [{"error": {}}, {"choices": None}, {"choices": [{"message": None}]}]
)
def test_malformed_response(signed_in, model, body):
    model.body = body
    assert chat(signed_in).status_code == 502


def test_upstream_error(signed_in, model):
    model.status = 500
    assert chat(signed_in).status_code == 502


def test_timeout(signed_in, model):
    def time_out():
        raise httpx.ReadTimeout("slow")

    model.during_call = time_out
    assert chat(signed_in).status_code == 502


def test_keeps_changes_made_during_the_call(signed_in, model):
    def rename():
        board = signed_in.get("/api/board").json()
        board["columns"][0]["title"] = "Renamed"
        signed_in.put("/api/board", json=board)

    model.during_call = rename
    model.answer(create())
    board = chat(signed_in).json()["board"]
    assert board["columns"][0]["title"] == "Renamed"
    assert len(column_cards(board, 0)) == 3
