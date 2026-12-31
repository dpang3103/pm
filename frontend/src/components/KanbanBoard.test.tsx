import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { KanbanBoard } from "@/components/KanbanBoard";
import { ApiError, getBoard, saveBoard, sendChat } from "@/lib/api";
import type { BoardData } from "@/lib/kanban";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  getBoard: vi.fn(),
  saveBoard: vi.fn(),
  sendChat: vi.fn(),
}));

const board: BoardData = {
  columns: [
    { id: "col-a", title: "First", cardIds: ["card-1"] },
    { id: "col-b", title: "Second", cardIds: [] },
  ],
  cards: { "card-1": { id: "card-1", title: "Existing", details: "Text" } },
};

const onSignOut = vi.fn();
const onSessionExpired = vi.fn();

const renderBoard = async () => {
  render(
    <KanbanBoard onSignOut={onSignOut} onSessionExpired={onSessionExpired} />
  );
  return (await screen.findAllByTestId(/^column-/))[0];
};

const rename = async (column: HTMLElement, title: string) => {
  const input = within(column).getByLabelText("Column title");
  await userEvent.clear(input);
  await userEvent.type(input, `${title}{Enter}`);
};

const lastSaved = () => vi.mocked(saveBoard).mock.lastCall![0];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getBoard).mockResolvedValue(board);
  vi.mocked(saveBoard).mockImplementation(async (saved) => saved);
});

describe("KanbanBoard", () => {
  it("renders the board from the API", async () => {
    const column = await renderBoard();
    expect(screen.getAllByTestId(/^column-/)).toHaveLength(2);
    expect(within(column).getByText("Existing")).toBeInTheDocument();
  });

  it("saves a column rename once, when finished", async () => {
    await rename(await renderBoard(), "New Name");
    expect(saveBoard).toHaveBeenCalledTimes(1);
    expect(lastSaved().columns[0].title).toBe("New Name");
  });

  it("restores the title when renamed to blank", async () => {
    const column = await renderBoard();
    const input = within(column).getByLabelText("Column title");
    await userEvent.clear(input);
    await userEvent.tab();
    expect(input).toHaveValue("First");
    expect(saveBoard).not.toHaveBeenCalled();
  });

  it("adds and removes a card", async () => {
    const column = await renderBoard();
    await userEvent.click(
      within(column).getByRole("button", { name: /add a card/i })
    );
    await userEvent.type(
      within(column).getByPlaceholderText(/card title/i),
      "New card"
    );
    await userEvent.type(
      within(column).getByPlaceholderText(/details/i),
      "Notes"
    );
    await userEvent.click(
      within(column).getByRole("button", { name: /add card/i })
    );
    expect(within(column).getByText("New card")).toBeInTheDocument();
    await waitFor(() => expect(Object.keys(lastSaved().cards)).toHaveLength(2));

    await userEvent.click(
      within(column).getByRole("button", { name: /delete new card/i })
    );
    expect(within(column).queryByText("New card")).not.toBeInTheDocument();
    await waitFor(() => expect(lastSaved()).toEqual(board));
  });

  it("edits a card", async () => {
    const column = await renderBoard();
    await userEvent.click(
      within(column).getByRole("button", { name: "Edit Existing" })
    );
    const title = within(column).getByPlaceholderText(/card title/i);
    await userEvent.clear(title);
    await userEvent.type(title, "Changed");
    await userEvent.click(within(column).getByRole("button", { name: "Save" }));
    expect(within(column).getByText("Changed")).toBeInTheDocument();
    expect(lastSaved().cards["card-1"]).toEqual({
      id: "card-1",
      title: "Changed",
      details: "Text",
    });
  });

  it("sends saves one at a time, in order", async () => {
    const column = await renderBoard();
    let finishFirst = () => {};
    vi.mocked(saveBoard).mockImplementationOnce(
      (saved) =>
        new Promise((resolve) => {
          finishFirst = () => resolve(saved);
        })
    );
    await rename(column, "One");
    await rename(column, "Two");
    expect(saveBoard).toHaveBeenCalledTimes(1);
    finishFirst();
    await waitFor(() => expect(saveBoard).toHaveBeenCalledTimes(2));
    expect(lastSaved().columns[0].title).toBe("Two");
  });

  it("shows an error and restores the saved board when a save fails", async () => {
    const column = await renderBoard();
    vi.mocked(saveBoard).mockRejectedValue(new ApiError(500, "Broken"));
    await rename(column, "Lost");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "could not be saved"
    );
    await waitFor(() =>
      expect(within(column).getByLabelText("Column title")).toHaveValue("First")
    );
  });

  it("reports an expired session", async () => {
    const column = await renderBoard();
    vi.mocked(saveBoard).mockRejectedValue(new ApiError(401, "Not signed in"));
    await rename(column, "Lost");
    await waitFor(() => expect(onSessionExpired).toHaveBeenCalled());
  });

  it("waits for saves, locks the board, then shows the AI's changes", async () => {
    const column = await renderBoard();
    let finishSave = () => {};
    vi.mocked(saveBoard).mockImplementationOnce(
      (saved) =>
        new Promise((resolve) => {
          finishSave = () => resolve(saved);
        })
    );
    let finishChat = () => {};
    vi.mocked(sendChat).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishChat = () =>
            resolve({
              reply: "Renamed it.",
              board: {
                ...board,
                cards: { "card-1": { ...board.cards["card-1"], title: "By AI" } },
              },
            });
        })
    );

    await rename(column, "Pending");
    await userEvent.click(screen.getByRole("button", { name: "Ask AI" }));
    await userEvent.type(screen.getByLabelText("Message"), "Rename it{Enter}");
    expect(sendChat).not.toHaveBeenCalled();
    expect(column.parentElement).toHaveAttribute("inert");

    finishSave();
    await waitFor(() => expect(sendChat).toHaveBeenCalledWith("Rename it", []));
    finishChat();
    expect(await screen.findByText("By AI")).toBeInTheDocument();
    expect(screen.getByText("Renamed it.")).toBeInTheDocument();
    expect(column.parentElement).not.toHaveAttribute("inert");
  });

  it("shows an error when sign-out fails", async () => {
    await renderBoard();
    onSignOut.mockRejectedValue(new Error("Broken"));
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not sign out"
    );
  });

  it("keeps the AI's changes to a card whose edit form is open", async () => {
    const column = await renderBoard();
    vi.mocked(sendChat).mockResolvedValue({
      reply: "Done.",
      board: {
        ...board,
        cards: { "card-1": { id: "card-1", title: "By AI", details: "By AI" } },
      },
    });
    await userEvent.click(
      within(column).getByRole("button", { name: "Edit Existing" })
    );
    await userEvent.type(within(column).getByLabelText("Details"), " typed");
    await userEvent.click(screen.getByRole("button", { name: "Ask AI" }));
    await userEvent.type(screen.getByLabelText("Message"), "Edit it{Enter}");
    await screen.findByText("Done.");
    await userEvent.click(within(column).getByRole("button", { name: "Save" }));
    // The untouched title follows the AI; the details being typed are kept
    expect(lastSaved().cards["card-1"]).toEqual({
      id: "card-1",
      title: "By AI",
      details: "Text typed",
    });
  });
});
