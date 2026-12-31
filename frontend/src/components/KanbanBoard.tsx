"use client";

import { useEffect, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import clsx from "clsx";
import { ChatSidebar } from "@/components/ChatSidebar";
import { KanbanColumn } from "@/components/KanbanColumn";
import { KanbanCardPreview } from "@/components/KanbanCardPreview";
import {
  ApiError,
  getBoard,
  saveBoard,
  sendChat,
  type ChatMessage,
} from "@/lib/api";
import { findDropTarget } from "@/lib/collision";
import { createId, moveCard, type BoardData } from "@/lib/kanban";

type KanbanBoardProps = {
  onSignOut: () => Promise<void>;
  onSessionExpired: () => void;
};

export const KanbanBoard = ({
  onSignOut,
  onSessionExpired,
}: KanbanBoardProps) => {
  const [board, setBoard] = useState<BoardData | null>(null);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isAiWorking, setIsAiWorking] = useState(false);
  const saveQueue = useRef(Promise.resolve());
  const lastSaveId = useRef(0);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleError = (cause: unknown, message: string) => {
    if (cause instanceof ApiError && cause.status === 401) {
      onSessionExpired();
    } else {
      setError(message);
    }
  };

  useEffect(() => {
    getBoard().then(setBoard, (cause) =>
      handleError(cause, "Could not load your board. Refresh to try again.")
    );
    // Load once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!board) {
    return error ? (
      <p role="alert" className="p-12 text-center text-sm font-semibold text-red-700">
        {error}
      </p>
    ) : null;
  }

  // Saves run one at a time, in order. Each sends the whole board, so if one
  // fails while another is queued, the later one still includes its changes.
  const updateBoard = (next: BoardData) => {
    setBoard(next);
    const saveId = ++lastSaveId.current;
    saveQueue.current = saveQueue.current.then(async () => {
      try {
        await saveBoard(next);
        setError("");
      } catch (cause) {
        if (saveId !== lastSaveId.current) {
          return;
        }
        handleError(cause, "Your last change could not be saved.");
        const saved = await getBoard().catch(() => null);
        if (saved && saveId === lastSaveId.current) {
          setBoard(saved);
        }
      }
    });
  };

  // The board is locked while the AI works, so its result cannot overwrite an edit
  const handleChat = async (message: string, history: ChatMessage[]) => {
    setIsAiWorking(true);
    try {
      await saveQueue.current;
      const { reply, board: updated } = await sendChat(message, history);
      setBoard(updated);
      return reply;
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) {
        onSessionExpired();
      }
      throw cause;
    } finally {
      setIsAiWorking(false);
    }
  };

  const handleSignOut = async () => {
    await saveQueue.current;
    try {
      await onSignOut();
    } catch {
      setError("Could not sign out. Please try again.");
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveCardId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveCardId(null);

    if (!over || active.id === over.id) {
      return;
    }

    const columns = moveCard(
      board.columns,
      active.id as string,
      over.id as string
    );
    if (columns !== board.columns) {
      updateBoard({ ...board, columns });
    }
  };

  const handleRenameColumn = (columnId: string, title: string) => {
    updateBoard({
      ...board,
      columns: board.columns.map((column) =>
        column.id === columnId ? { ...column, title } : column
      ),
    });
  };

  const handleAddCard = (columnId: string, title: string, details: string) => {
    const id = createId("card");
    updateBoard({
      cards: {
        ...board.cards,
        [id]: { id, title, details: details || "No details yet." },
      },
      columns: board.columns.map((column) =>
        column.id === columnId
          ? { ...column, cardIds: [...column.cardIds, id] }
          : column
      ),
    });
  };

  const handleEditCard = (id: string, title: string, details: string) => {
    updateBoard({
      ...board,
      cards: { ...board.cards, [id]: { id, title, details } },
    });
  };

  const handleDeleteCard = (columnId: string, cardId: string) => {
    updateBoard({
      cards: Object.fromEntries(
        Object.entries(board.cards).filter(([id]) => id !== cardId)
      ),
      columns: board.columns.map((column) =>
        column.id === columnId
          ? {
              ...column,
              cardIds: column.cardIds.filter((id) => id !== cardId),
            }
          : column
      ),
    });
  };

  const activeCard = activeCardId ? board.cards[activeCardId] : null;

  return (
    <div
      className={clsx("relative overflow-hidden", isChatOpen && "lg:pr-[360px]")}
    >
      <div className="pointer-events-none absolute left-0 top-0 h-[420px] w-[420px] -translate-x-1/3 -translate-y-1/3 rounded-full bg-[radial-gradient(circle,_rgba(32,157,215,0.25)_0%,_rgba(32,157,215,0.05)_55%,_transparent_70%)]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-[520px] w-[520px] translate-x-1/4 translate-y-1/4 rounded-full bg-[radial-gradient(circle,_rgba(117,57,145,0.18)_0%,_rgba(117,57,145,0.05)_55%,_transparent_75%)]" />

      <main className="relative mx-auto flex min-h-screen max-w-[1500px] flex-col gap-10 px-6 pb-16 pt-12">
        <header className="flex flex-col gap-6 rounded-[32px] border border-[var(--stroke)] bg-white/80 p-8 shadow-[var(--shadow)] backdrop-blur">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.35em] text-[var(--gray-text)]">
                Single Board Kanban
              </p>
              <h1 className="mt-3 font-display text-4xl font-semibold text-[var(--navy-dark)]">
                Kanban Studio
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--gray-text)]">
                Keep momentum visible. Rename columns, drag cards between stages,
                and capture quick notes without getting buried in settings.
              </p>
            </div>
            <div className="flex flex-col items-end gap-4">
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-full border border-[var(--stroke)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--primary-blue)] transition hover:border-[var(--primary-blue)]"
              >
                Sign out
              </button>
              <div className="rounded-2xl border border-[var(--stroke)] bg-[var(--surface)] px-5 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[var(--gray-text)]">
                  Focus
                </p>
                <p className="mt-2 text-lg font-semibold text-[var(--primary-blue)]">
                  One board. Five columns. Zero clutter.
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {board.columns.map((column) => (
              <div
                key={column.id}
                className="flex items-center gap-2 rounded-full border border-[var(--stroke)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--navy-dark)]"
              >
                <span className="h-2 w-2 rounded-full bg-[var(--accent-yellow)]" />
                {column.title}
              </div>
            ))}
          </div>
        </header>

        {error && (
          <p role="alert" className="text-sm font-semibold text-red-700">
            {error}
          </p>
        )}

        <DndContext
          sensors={sensors}
          collisionDetection={findDropTarget(board.columns)}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <section
            inert={isAiWorking}
            className={clsx(
              "-m-4 grid gap-6 p-4 transition-opacity lg:auto-cols-[minmax(210px,1fr)] lg:grid-flow-col lg:overflow-x-auto",
              isAiWorking && "opacity-60"
            )}
          >
            {board.columns.map((column) => (
              <KanbanColumn
                key={column.id}
                column={column}
                cards={column.cardIds.map((cardId) => board.cards[cardId])}
                onRename={handleRenameColumn}
                onAddCard={handleAddCard}
                onEditCard={handleEditCard}
                onDeleteCard={handleDeleteCard}
              />
            ))}
          </section>
          <DragOverlay>
            {activeCard ? (
              <div className="w-[260px]">
                <KanbanCardPreview card={activeCard} />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </main>

      <ChatSidebar
        isOpen={isChatOpen}
        onToggle={() => setIsChatOpen(!isChatOpen)}
        onSend={handleChat}
      />
    </div>
  );
};
