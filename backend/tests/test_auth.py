import pytest
from conftest import login


def test_me_requires_sign_in(client):
    assert client.get("/api/me").status_code == 401


def test_login_starts_session(client):
    response = login(client)
    assert response.status_code == 200
    assert "httponly" in response.headers["set-cookie"].lower()
    assert client.get("/api/me").json() == {"username": "user"}


@pytest.mark.parametrize(
    ("username", "password"), [("user", "wrong"), ("other", "password")]
)
def test_login_rejects_bad_credentials(client, username, password):
    assert login(client, username, password).status_code == 401
    assert client.get("/api/me").status_code == 401


def test_logout_ends_session(client):
    login(client)
    assert client.post("/api/logout").status_code == 204
    assert client.get("/api/me").status_code == 401


def test_forged_cookie_is_rejected(client):
    client.cookies.set("session", "eyJ1c2VybmFtZSI6InVzZXIifQ==.fake.fake")
    assert client.get("/api/me").status_code == 401
