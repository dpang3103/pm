import type { BoardData } from "@/lib/kanban";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

const request = async (method: string, path: string, body?: unknown) => {
  const response = await fetch(`/api${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw new Error("Could not reach the server. Please try again.");
  });
  if (!response.ok) {
    const { detail } = await response.json().catch(() => ({ detail: null }));
    throw new ApiError(
      response.status,
      typeof detail === "string" ? detail : "Something went wrong"
    );
  }
  return response.status === 204 ? undefined : response.json();
};

export const getMe = (): Promise<{ username: string }> => request("GET", "/me");

export const login = (
  username: string,
  password: string
): Promise<{ username: string }> =>
  request("POST", "/login", { username, password });

export const logout = (): Promise<void> => request("POST", "/logout");

export const getBoard = (): Promise<BoardData> => request("GET", "/board");

export const saveBoard = (board: BoardData): Promise<BoardData> =>
  request("PUT", "/board", board);

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export const sendChat = (
  message: string,
  history: ChatMessage[]
): Promise<{ reply: string; board: BoardData }> =>
  request("POST", "/chat", { message, history });
