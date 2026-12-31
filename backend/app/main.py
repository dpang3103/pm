import os
import secrets
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from starlette.middleware.sessions import SessionMiddleware

from app import ai, db
from app.models import Board

USERNAME = "user"
PASSWORD = "password"

STATIC_DIR = os.environ.get(
    "STATIC_DIR", Path(__file__).parents[2] / "frontend" / "out"
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_db()
    yield


app = FastAPI(title="Project Management", lifespan=lifespan)
app.add_middleware(SessionMiddleware, secret_key=secrets.token_hex(32))


class Credentials(BaseModel):
    username: str
    password: str


class ChatRequest(BaseModel):
    message: str
    history: list[ai.Message]


class ChatResponse(BaseModel):
    reply: str
    board: Board


def current_user(request: Request) -> str:
    username = request.session.get("username")
    if username is None:
        raise HTTPException(401, "Not signed in")
    return username


CurrentUser = Annotated[str, Depends(current_user)]


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/login")
def login(credentials: Credentials, request: Request) -> dict[str, str]:
    if (credentials.username, credentials.password) != (USERNAME, PASSWORD):
        raise HTTPException(401, "Incorrect username or password")
    request.session["username"] = credentials.username
    return {"username": credentials.username}


@app.post("/api/logout", status_code=204)
def logout(request: Request) -> None:
    request.session.clear()


@app.get("/api/me")
def me(username: CurrentUser) -> dict[str, str]:
    return {"username": username}


@app.get("/api/board")
def read_board(username: CurrentUser) -> Board:
    return db.get_board(username)


@app.put("/api/board")
def replace_board(board: Board, username: CurrentUser) -> Board:
    return db.update_board(username, lambda _: board)


@app.post("/api/chat")
def chat(request: ChatRequest, username: CurrentUser) -> ChatResponse:
    try:
        answer = ai.ask(db.get_board(username), request.history, request.message)
        # Apply to the latest saved board, which may have changed during the AI call
        board = db.update_board(
            username, lambda latest: ai.apply(latest, answer.operations)
        )
    except ai.AIError as error:
        raise HTTPException(502, str(error)) from error
    return ChatResponse(reply=answer.reply, board=board)


app.mount("/", StaticFiles(directory=STATIC_DIR, html=True))
