import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from "react";
import {
  computeDropTargetIndex,
  type ItemVerticalRect,
} from "../../../domain/plannedDishReorder";

export interface DropIndicatorState {
  targetIndex: number;
  position: "before" | "after";
}

interface ActiveDrag {
  pointerId: number;
  dishId: string;
  targetIndex: number | null;
}

function measureChildRects(list: HTMLOListElement): ItemVerticalRect[] {
  return Array.from(list.children).map((child) => {
    const rect = child.getBoundingClientRect();
    return { top: rect.top, height: rect.height };
  });
}

function resolveDropIndicator(
  fromIndex: number,
  targetIndex: number,
): DropIndicatorState | null {
  if (targetIndex === fromIndex) return null;
  return {
    targetIndex,
    position: targetIndex < fromIndex ? "before" : "after",
  };
}

function isSameDropIndicator(
  a: DropIndicatorState | null,
  b: DropIndicatorState | null,
): boolean {
  return a?.targetIndex === b?.targetIndex && a?.position === b?.position;
}

function useDragWindowListeners(params: {
  listRef: RefObject<HTMLOListElement | null>;
  dragRef: RefObject<ActiveDrag | null>;
  itemIdsRef: RefObject<readonly string[]>;
  commitRef: RefObject<(fromIndex: number, toIndex: number) => void>;
  onCancel: () => void;
  onIndicator: (next: DropIndicatorState | null) => void;
}) {
  const { listRef, dragRef, itemIdsRef, commitRef, onCancel, onIndicator } =
    params;
  useEffect(() => {
    const handleMove = (event: globalThis.PointerEvent) => {
      const active = dragRef.current;
      const list = listRef.current;
      if (!active || !list || event.pointerId !== active.pointerId) return;
      const fromIndex = itemIdsRef.current.indexOf(active.dishId);
      if (fromIndex === -1) {
        onCancel();
        return;
      }
      const next = computeDropTargetIndex(
        event.clientY,
        measureChildRects(list),
        fromIndex,
      );
      active.targetIndex = next;
      onIndicator(resolveDropIndicator(fromIndex, next));
    };
    const handleUp = (event: globalThis.PointerEvent) => {
      const active = dragRef.current;
      if (!active || event.pointerId !== active.pointerId) return;
      const { dishId, targetIndex } = active;
      onCancel();
      const fromIndex = itemIdsRef.current.indexOf(dishId);
      if (
        fromIndex !== -1 &&
        targetIndex !== null &&
        targetIndex !== fromIndex
      ) {
        commitRef.current(fromIndex, targetIndex);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && dragRef.current) onCancel();
    };
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [listRef, dragRef, itemIdsRef, commitRef, onCancel, onIndicator]);
}

export function usePointerReorder(
  listRef: RefObject<HTMLOListElement | null>,
  itemIds: readonly string[],
  onCommit: (fromIndex: number, toIndex: number) => void,
) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropIndicator, setDropIndicator] = useState<DropIndicatorState | null>(
    null,
  );
  const dragRef = useRef<ActiveDrag | null>(null);
  const itemIdsRef = useRef(itemIds);
  const commitRef = useRef(onCommit);

  useEffect(() => {
    itemIdsRef.current = itemIds;
    commitRef.current = onCommit;
  }, [itemIds, onCommit]);

  const handleCancel = useCallback(() => {
    dragRef.current = null;
    setDraggingId(null);
    setDropIndicator(null);
  }, []);
  const handleIndicator = useCallback((next: DropIndicatorState | null) => {
    setDropIndicator((prev) => (isSameDropIndicator(prev, next) ? prev : next));
  }, []);

  useDragWindowListeners({
    listRef,
    dragRef,
    itemIdsRef,
    commitRef,
    onCancel: handleCancel,
    onIndicator: handleIndicator,
  });

  const handlePointerDown = (
    dishId: string,
    event: PointerEvent<HTMLSpanElement>,
  ) => {
    if (event.button !== 0) return;
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      // Bỏ qua nếu trình duyệt không hỗ trợ capture với pointerId này
    }
    dragRef.current = { pointerId: event.pointerId, dishId, targetIndex: null };
    setDraggingId(dishId);
    setDropIndicator(null);
  };

  return { draggingId, dropIndicator, handlePointerDown };
}
