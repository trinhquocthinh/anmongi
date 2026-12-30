import type { PlannedDishDto } from "@trinhquocthinh/contracts";
import {
  useEffect,
  useId,
  useRef,
  type PointerEvent,
  type RefObject,
} from "react";
import {
  CardListSkeleton,
  InlineErrorAlert,
} from "../../../../../shared/components/QueryFeedback";
import {
  MAX_PLANNED_DISHES,
  moveItemByStep,
  moveItemToIndex,
} from "../../../domain/plannedDishReorder";
import styles from "../../components/plannedDishes.module.css";
import { PlannedDishRow } from "../../components/PlannedDishRow";
import { QueueFooter, QueueHeader } from "./PlannedDishesParts";
import {
  computeRowShiftY,
  usePointerReorder,
  type DragVisualState,
} from "./usePointerReorder";

interface PlannedQueueSectionProps {
  items: readonly PlannedDishDto[] | null;
  isLoading: boolean;
  loadError: unknown;
  isReadOnly: boolean;
  isSaving: boolean;
  servingsError: { dishId: string; message: string } | null;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onRetryLoad: () => void;
  onChangeServings: (item: PlannedDishDto, nextServings: number) => void;
  onReorder: (
    orderedIds: string[],
    dishName: string,
    newPosition: number,
  ) => Promise<boolean>;
  onRemove: (item: PlannedDishDto) => Promise<boolean>;
  onSwap: (item: PlannedDishDto) => void;
  onCheckIn: (item: PlannedDishDto) => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

interface PendingMoveFocus {
  dishId: string;
  direction: "up" | "down";
}

function restoreMoveButtonFocus(
  list: HTMLOListElement | null,
  items: readonly PlannedDishDto[],
  pending: PendingMoveFocus,
) {
  if (!list) return;
  const idx = items.findIndex((item) => item.id === pending.dishId);
  if (idx === -1) return;
  const preferUp = pending.direction === "up";
  const useDown =
    (preferUp && idx === 0) || (!preferUp && idx < items.length - 1);
  const selector = useDown
    ? `[data-move-down="${pending.dishId}"]`
    : `[data-move-up="${pending.dishId}"]`;
  list.querySelector<HTMLButtonElement>(selector)?.focus();
}

interface QueueListBodyProps {
  items: readonly PlannedDishDto[] | null;
  isLoading: boolean;
  isReadOnly: boolean;
  isSaving: boolean;
  dragState: DragVisualState;
  settledId: string | null;
  servingsError: { dishId: string; message: string } | null;
  listRef: RefObject<HTMLOListElement | null>;
  onChangeServings: (item: PlannedDishDto, nextServings: number) => void;
  onStepMove: (index: number, delta: -1 | 1) => void;
  onRemove: (item: PlannedDishDto) => void;
  onSwap: (item: PlannedDishDto) => void;
  onCheckIn: (item: PlannedDishDto) => void;
  onDragHandlePointerDown: (
    dishId: string,
    event: PointerEvent<HTMLSpanElement>,
  ) => void;
}

function QueueListBody(props: QueueListBodyProps) {
  const { items, isLoading, servingsError, listRef, dragState, settledId } =
    props;
  if (isLoading) {
    return <CardListSkeleton count={3} label="Đang tải Món sắp nấu" />;
  }
  if (items === null) return null;
  if (items.length === 0) {
    return (
      <div className={styles.queueEmptyBox}>
        <p className={styles.emptyText}>
          Chưa chọn món nào — chọn 1–7 món bên dưới để tự gom danh sách đi chợ
          cho cả kỳ.
        </p>
      </div>
    );
  }
  return (
    <ol ref={listRef} className={styles.queueList}>
      {items.map((item, index) => {
        const isDragging = dragState.draggingId === item.id;
        return (
          <PlannedDishRow
            key={item.id}
            item={item}
            index={index}
            totalCount={items.length}
            isReadOnly={props.isReadOnly}
            isSaving={props.isSaving}
            isDragging={isDragging}
            dragOffsetY={isDragging ? dragState.dragDeltaY : 0}
            shiftOffsetY={isDragging ? 0 : computeRowShiftY(index, dragState)}
            isSettled={settledId === item.id}
            servingsError={
              servingsError?.dishId === item.id ? servingsError.message : null
            }
            onChangeServings={props.onChangeServings}
            onMoveUp={(idx) => props.onStepMove(idx, -1)}
            onMoveDown={(idx) => props.onStepMove(idx, 1)}
            onRemove={props.onRemove}
            onSwap={props.onSwap}
            onCheckIn={props.onCheckIn}
            onDragHandlePointerDown={props.onDragHandlePointerDown}
          />
        );
      })}
    </ol>
  );
}

function useQueueReorderHandlers(
  items: readonly PlannedDishDto[] | null,
  listRef: RefObject<HTMLOListElement | null>,
  onReorder: PlannedQueueSectionProps["onReorder"],
) {
  const pendingFocusRef = useRef<PendingMoveFocus | null>(null);
  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending || !items) return;
    pendingFocusRef.current = null;
    restoreMoveButtonFocus(listRef.current, items, pending);
  }, [items, listRef]);

  const handleStepMove = (index: number, delta: -1 | 1) => {
    if (!items) return;
    const target = items[index];
    const nextIds = moveItemByStep(
      items.map((item) => item.id),
      index,
      delta,
    );
    if (!target || !nextIds) return;
    pendingFocusRef.current = {
      dishId: target.id,
      direction: delta === -1 ? "up" : "down",
    };
    void onReorder(nextIds, target.dishSnapshot.name, index + delta + 1).then(
      (ok) => {
        if (!ok) pendingFocusRef.current = null;
      },
    );
  };

  const itemIds = items ? items.map((item) => item.id) : [];
  const pointer = usePointerReorder(listRef, itemIds, (fromIndex, toIndex) => {
    if (!items) return;
    const target = items[fromIndex];
    const nextIds = moveItemToIndex(
      items.map((item) => item.id),
      fromIndex,
      toIndex,
    );
    if (target && nextIds) {
      void onReorder(nextIds, target.dishSnapshot.name, toIndex + 1);
    }
  });

  return { handleStepMove, ...pointer };
}

function useEscapeToClose(isOpen: boolean, onClose?: () => void) {
  useEffect(() => {
    if (!isOpen || !onClose) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);
}

export function PlannedQueueSection(props: PlannedQueueSectionProps) {
  const { headingRef, items, isMobileOpen = false, onCloseMobile } = props;
  const headingId = useId();
  const listRef = useRef<HTMLOListElement>(null);
  const reorder = useQueueReorderHandlers(items, listRef, props.onReorder);
  useEscapeToClose(isMobileOpen, onCloseMobile);

  const handleRemove = async (item: PlannedDishDto) => {
    if (await props.onRemove(item)) headingRef.current?.focus();
  };

  return (
    <>
      <div
        aria-hidden="true"
        className={`${styles.sheetBackdrop} ${isMobileOpen ? styles.sheetBackdropOpen : ""}`}
        onClick={onCloseMobile}
      />
      <section
        aria-labelledby={headingId}
        className={`${styles.section} ${styles.queueCol} ${styles.queueCard} ${isMobileOpen ? styles.queueSheetOpen : ""}`}
      >
        <QueueHeader
          headingId={headingId}
          headingRef={headingRef}
          itemCount={items ? items.length : null}
          maxDishes={MAX_PLANNED_DISHES}
          onCloseMobile={onCloseMobile}
        />
        <div className={styles.queueScrollBody}>
          {props.loadError ? (
            <InlineErrorAlert
              error={props.loadError}
              onRetry={props.onRetryLoad}
            />
          ) : null}
          <QueueListBody
            items={items}
            isLoading={props.isLoading}
            isReadOnly={props.isReadOnly}
            isSaving={props.isSaving}
            dragState={reorder.dragState}
            settledId={reorder.settledId}
            servingsError={props.servingsError}
            listRef={listRef}
            onChangeServings={props.onChangeServings}
            onStepMove={reorder.handleStepMove}
            onRemove={(target) => void handleRemove(target)}
            onSwap={props.onSwap}
            onCheckIn={props.onCheckIn}
            onDragHandlePointerDown={reorder.handlePointerDown}
          />
          <QueueFooter count={items?.length ?? 0} />
        </div>
      </section>
    </>
  );
}
