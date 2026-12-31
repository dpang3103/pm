import {
  closestCenter,
  closestCorners,
  pointerWithin,
  type CollisionDetection,
} from "@dnd-kit/core";
import type { Column } from "@/lib/kanban";

/**
 * Finds the drop target from the column under the pointer. In another column it
 * is the card to insert before, or the column itself for the end. Outside every
 * column there is no target, so the drag is cancelled.
 */
export const findDropTarget =
  (columns: Column[]): CollisionDetection =>
  (args) => {
    const { active, droppableContainers, droppableRects, pointerCoordinates } =
      args;
    // Keyboard drags have no pointer
    if (!pointerCoordinates) {
      return closestCorners(args);
    }

    const hits = pointerWithin(args);
    const column = columns.find(({ id }) => hits.some((hit) => hit.id === id));
    if (!column) {
      return [];
    }

    if (column.cardIds.includes(active.id as string)) {
      return closestCenter({
        ...args,
        droppableContainers: droppableContainers.filter(({ id }) =>
          column.cardIds.includes(id as string)
        ),
      });
    }

    const nextCardId = column.cardIds.find((id) => {
      const rect = droppableRects.get(id);
      return rect && pointerCoordinates.y < rect.top + rect.height / 2;
    });
    return [{ id: nextCardId ?? column.id }];
  };
