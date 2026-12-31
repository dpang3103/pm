import { useEffect, useRef, useState, type FormEvent } from "react";
import clsx from "clsx";
import type { ChatMessage } from "@/lib/api";

type ChatSidebarProps = {
  isOpen: boolean;
  onToggle: () => void;
  onSend: (message: string, history: ChatMessage[]) => Promise<string>;
};

export const ChatSidebar = ({ isOpen, onToggle, onSend }: ChatSidebarProps) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isWaiting, setIsWaiting] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, isWaiting, error, isOpen]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = input.trim();
    if (!message || isWaiting) {
      return;
    }
    const withQuestion: ChatMessage[] = [
      ...messages,
      { role: "user", content: message },
    ];
    setMessages(withQuestion);
    setInput("");
    setError("");
    setIsWaiting(true);
    try {
      const reply = await onSend(message, messages);
      setMessages([...withQuestion, { role: "assistant", content: reply }]);
    } catch (cause) {
      // Put the question back so it can be sent again
      setMessages(messages);
      setInput(message);
      setError((cause as Error).message);
    } finally {
      setIsWaiting(false);
    }
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onToggle}
        className="fixed bottom-6 right-6 z-20 rounded-full bg-[var(--secondary-purple)] px-6 py-4 text-xs font-semibold uppercase tracking-wide text-white shadow-[var(--shadow)] transition hover:brightness-110"
      >
        Ask AI
      </button>
    );
  }

  return (
    <aside
      aria-label="AI assistant"
      className="fixed inset-y-0 right-0 z-20 flex w-full flex-col border-l border-[var(--stroke)] bg-white shadow-[var(--shadow)] sm:w-[360px]"
    >
      <div className="flex items-start justify-between border-b border-[var(--stroke)] p-6">
        <div>
          <div className="h-2 w-10 rounded-full bg-[var(--accent-yellow)]" />
          <h2 className="mt-3 font-display text-xl font-semibold text-[var(--navy-dark)]">
            AI assistant
          </h2>
        </div>
        <button
          type="button"
          onClick={onToggle}
          className="rounded-full border border-[var(--stroke)] px-3 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--gray-text)] transition hover:text-[var(--navy-dark)]"
        >
          Close
        </button>
      </div>

      <div
        ref={listRef}
        role="log"
        className="flex flex-1 flex-col gap-3 overflow-y-auto p-6 text-sm leading-6"
      >
        {messages.length === 0 && (
          <p className="text-[var(--gray-text)]">
            Ask about your board, or have cards created, edited or moved. For
            example: &ldquo;Move everything in Review to Done.&rdquo;
          </p>
        )}
        {messages.map((message, index) => (
          <p
            key={index}
            className={clsx(
              "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3",
              message.role === "user"
                ? "self-end bg-[var(--primary-blue)] text-white"
                : "self-start bg-[var(--surface)] text-[var(--navy-dark)]"
            )}
          >
            {message.content}
          </p>
        ))}
        {isWaiting && (
          <p className="animate-pulse text-[var(--gray-text)]">Thinking...</p>
        )}
        {error && (
          <p role="alert" className="font-semibold text-red-700">
            {error}
          </p>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex gap-2 border-t border-[var(--stroke)] p-4"
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask or give an instruction"
          aria-label="Message"
          className="min-w-0 flex-1 rounded-xl border border-[var(--stroke)] px-3 py-2 text-sm text-[var(--navy-dark)] outline-none transition focus:border-[var(--primary-blue)]"
          autoFocus
        />
        <button
          type="submit"
          disabled={isWaiting}
          className="rounded-full bg-[var(--secondary-purple)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:brightness-110 disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </aside>
  );
};
