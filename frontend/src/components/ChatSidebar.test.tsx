import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { ChatSidebar } from "@/components/ChatSidebar";

const send = (text: string) =>
  userEvent.type(screen.getByLabelText("Message"), `${text}{Enter}`);

const renderOpen = (onSend: (message: string) => Promise<string>) =>
  render(<ChatSidebar isOpen onToggle={() => {}} onSend={onSend} />);

describe("ChatSidebar", () => {
  it("shows only the open button when closed", async () => {
    const onToggle = vi.fn();
    render(<ChatSidebar isOpen={false} onToggle={onToggle} onSend={vi.fn()} />);
    expect(screen.queryByLabelText("Message")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Ask AI" }));
    expect(onToggle).toHaveBeenCalled();
  });

  it("shows replies and sends earlier messages as history", async () => {
    const onSend = vi.fn().mockResolvedValueOnce("Hello").mockResolvedValue("Eight");
    renderOpen(onSend);
    await send("Hi");
    expect(await screen.findByText("Hello")).toBeInTheDocument();
    await send("How many cards?");
    expect(await screen.findByText("Eight")).toBeInTheDocument();
    expect(onSend).toHaveBeenLastCalledWith("How many cards?", [
      { role: "user", content: "Hi" },
      { role: "assistant", content: "Hello" },
    ]);
  });

  it("shows a waiting state and blocks a second send", async () => {
    const onSend = vi.fn(() => new Promise<string>(() => {}));
    renderOpen(onSend);
    await send("Hi");
    expect(screen.getByText("Thinking...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    await send("Again");
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it("ignores a blank message", async () => {
    const onSend = vi.fn();
    renderOpen(onSend);
    await send("   ");
    expect(onSend).not.toHaveBeenCalled();
  });

  it("shows an error and keeps the question for retry", async () => {
    renderOpen(vi.fn().mockRejectedValue(new Error("AI is unavailable")));
    await send("Hi");
    expect(await screen.findByRole("alert")).toHaveTextContent("AI is unavailable");
    expect(screen.getByLabelText("Message")).toHaveValue("Hi");
  });
});
