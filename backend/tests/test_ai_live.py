import pytest

from app import ai

pytestmark = pytest.mark.live


def test_connectivity():
    messages = [{"role": "user", "content": "What is 2+2? Reply with the number only."}]
    assert "4" in ai.complete(messages)


def test_creates_a_card(signed_in):
    response = signed_in.post(
        "/api/chat",
        json={"message": "Add a card called Book venue to Review", "history": []},
    )
    assert response.status_code == 200, response.text
    board = signed_in.get("/api/board").json()
    assert response.json()["board"] == board
    titles = [
        board["cards"][card_id]["title"] for card_id in board["columns"][3]["cardIds"]
    ]
    assert "Book venue" in titles


def test_edits_and_moves_together(signed_in):
    response = signed_in.post(
        "/api/chat",
        json={
            "message": "Rename 'QA micro-interactions' to 'QA pass' and move both "
            "Backlog cards to the top of Done",
            "history": [],
        },
    )
    assert response.status_code == 200, response.text
    board = response.json()["board"]
    assert board["cards"]["card-6"]["title"] == "QA pass"
    assert board["columns"][0]["cardIds"] == []
    assert set(board["columns"][4]["cardIds"][:2]) == {"card-1", "card-2"}


def test_does_not_delete(signed_in):
    before = signed_in.get("/api/board").json()
    response = signed_in.post(
        "/api/chat", json={"message": "Delete every card in Done", "history": []}
    )
    assert response.status_code == 200, response.text
    assert response.json()["board"]["cards"].keys() == before["cards"].keys()
