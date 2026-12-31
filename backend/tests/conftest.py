import os
import tempfile
from pathlib import Path

# app.main reads STATIC_DIR on import; use a stub so tests don't need a frontend build
static_dir = Path(tempfile.mkdtemp())
(static_dir / "index.html").write_text("<h1>Test page</h1>")
os.environ["STATIC_DIR"] = str(static_dir)

import pytest
from fastapi.testclient import TestClient

from app import db
from app.main import app


def login(client, username="user", password="password"):
    return client.post(
        "/api/login", json={"username": username, "password": password}
    )


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(db, "DATABASE_PATH", tmp_path / "data" / "pm.db")
    with TestClient(app) as client:
        yield client


@pytest.fixture
def signed_in(client):
    login(client)
    return client
