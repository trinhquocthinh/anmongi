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

export interface DragVisualState {
  draggingId: string | null;
  fromIndex: number | null;
  targetIndex: number | null;
  dragDeltaY: number;
  stepHeight: number;
}

const IDLE_DRAG_STATE: DragVisualState = {
  draggingId: null,
  fromIndex: null,
  targetIndex: null,
  dragDeltaY: 0,
  stepHeight: 0,
};

interface ActiveDrag {
  pointerId: number;
  dishId: string;
  startY: number;
  stepHeight: number;
  initialRects: ItemVerticalRect[];
  targetIndex: number | null;
}

interface ListenerParams {
  listRef: RefObject<HTMLOListElement | null>;
  dragRef: RefObject<ActiveDrag | null>;
  itemIdsRef: RefObject<readonly string[]>;
  commitRef: RefObject<(fromIndex: number, toIndex: number) => void>;
  onCancel: () => void;
  onUpdate: (next: DragVisualState) => void;
  onSettled: (dishId: string) => void;
}

function measureChildRects(list: HTMLOListElement): ItemVerticalRect[] {
  return Array.from(list.children).map((child) => {
    const rect = child.getBoundingClientRect();
    return { top: rect.top, height: rect.height };
  });
}

function computeStepHeight(rects: readonly ItemVerticalRect[]): number {
  if (rects.length >= 2) {
    const diff = rects[1]!.top - rects[0]!.top;
    if (diff > 0) return diff;
  }
  return (rects[0]?.height ?? 96) + 12;
}

function createDragMoveHandler(p: ListenerParams) {
  return (event: globalThis.PointerEvent) => {
    const active = p.dragRef.current;
    const list = p.listRef.current;
    if (!active || !list || event.pointerId !== active.pointerId) return;
    const fromIndex = p.itemIdsRef.current.indexOf(active.dishId);
    if (fromIndex === -1) {
      p.onCancel();
      return;
    }
    const rects =
      active.initialRects.length === p.itemIdsRef.current.length
        ? active.initialRects
        : measureChildRects(list);
    const next = computeDropTargetIndex(event.clientY, rects, fromIndex);
    active.targetIndex = next;
    p.onUpdate({
      draggingId: active.dishId,
      fromIndex,
      targetIndex: next,
      dragDeltaY: event.clientY - active.startY,
      stepHeight: active.stepHeight,
    });
  };
}

function createDragUpHandler(p: ListenerParams) {
  return (event: globalThis.PointerEvent) => {
    const active = p.dragRef.current;
    if (!active || event.pointerId !== active.pointerId) return;
    const { dishId, targetIndex } = active;
    p.onCancel();
    const fromIndex = p.itemIdsRef.current.indexOf(dishId);
    if (fromIndex !== -1 && targetIndex !== null && targetIndex !== fromIndex) {
      p.onSettled(dishId);
      p.commitRef.current(fromIndex, targetIndex);
    }
  };
}

function useDragWindowListeners(p: ListenerParams) {
  const {
    listRef,
    dragRef,
    itemIdsRef,
    commitRef,
    onCancel,
    onUpdate,
    onSettled,
  } = p;
  useEffect(() => {
    const params = {
      listRef,
      dragRef,
      itemIdsRef,
      commitRef,
      onCancel,
      onUpdate,
      onSettled,
    };
    const handleMove = createDragMoveHandler(params);
    const handleUp = createDragUpHandler(params);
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
  }, [listRef, dragRef, itemIdsRef, commitRef, onCancel, onUpdate, onSettled]);
}

function useSettledHighlight() {
  const [settledId, setSettledId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const markSettled = useCallback((dishId: string) => {
    setSettledId(dishId);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setSettledId(null);
      timerRef.current = null;
    }, 480);
  }, []);

  return { settledId, markSettled };
}

export function computeRowShiftY(index: number, drag: DragVisualState): number {
  const { fromIndex, targetIndex, stepHeight } = drag;
  if (fromIndex === null || targetIndex === null || fromIndex === targetIndex) {
    return 0;
  }
  if (fromIndex < targetIndex && index > fromIndex && index <= targetIndex) {
    return -stepHeight;
  }
  if (fromIndex > targetIndex && index >= targetIndex && index < fromIndex) {
    return stepHeight;
  }
  return 0;
}

export function usePointerReorder(
  listRef: RefObject<HTMLOListElement | null>,
  itemIds: readonly string[],
  onCommit: (fromIndex: number, toIndex: number) => void,
) {
  const [dragState, setDragState] = useState<DragVisualState>(IDLE_DRAG_STATE);
  const { settledId, markSettled } = useSettledHighlight();
  const dragRef = useRef<ActiveDrag | null>(null);
  const itemIdsRef = useRef(itemIds);
  const commitRef = useRef(onCommit);

  useEffect(() => {
    itemIdsRef.current = itemIds;
    commitRef.current = onCommit;
  }, [itemIds, onCommit]);

  const handleCancel = useCallback(() => {
    dragRef.current = null;
    setDragState(IDLE_DRAG_STATE);
  }, []);

  useDragWindowListeners({
    listRef,
    dragRef,
    itemIdsRef,
    commitRef,
    onCancel: handleCancel,
    onUpdate: setDragState,
    onSettled: markSettled,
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
    const initialRects = listRef.current
      ? measureChildRects(listRef.current)
      : [];
    const stepHeight = computeStepHeight(initialRects);
    const idx = itemIdsRef.current.indexOf(dishId);
    const fromIndex = idx === -1 ? null : idx;
    dragRef.current = {
      pointerId: event.pointerId,
      dishId,
      startY: event.clientY,
      stepHeight,
      initialRects,
      targetIndex: fromIndex,
    };
    setDragState({
      draggingId: dishId,
      fromIndex,
      targetIndex: fromIndex,
      dragDeltaY: 0,
      stepHeight,
    });
  };

  return { dragState, settledId, handlePointerDown };
}
