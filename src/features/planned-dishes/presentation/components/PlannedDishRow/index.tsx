import { OfflinePlannedBadge } from "../../../../../shared/components/OfflineQueueNotice";
import type { PlannedDishDto } from "@trinhquocthinh/contracts";
import type { PointerEvent } from "react";
import { RowActions } from "./RowActions";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import styles from "../plannedDishes.module.css";

export interface PlannedDishRowProps {
  item: PlannedDishDto;
  index: number;
  totalCount: number;
  isReadOnly: boolean;
  isSaving: boolean;
  isDragging?: boolean;
  dragOffsetY?: number;
  shiftOffsetY?: number;
  isSettled?: boolean;
  servingsError: string | null;
  onChangeServings: (item: PlannedDishDto, nextServings: number) => void;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  onRemove: (item: PlannedDishDto) => void;
  onSwap?: (item: PlannedDishDto) => void;
  onCheckIn?: (item: PlannedDishDto) => void;
  onDragHandlePointerDown?: (
    dishId: string,
    event: PointerEvent<HTMLSpanElement>,
  ) => void;
}

function buildRowTransform(
  isDragging: boolean,
  dragOffsetY: number,
  shiftOffsetY: number,
): string | undefined {
  if (isDragging) {
    return `translate3d(0, ${dragOffsetY}px, 0) scale(1.03) rotate(0.9deg)`;
  }
  return shiftOffsetY !== 0
    ? `translate3d(0, ${shiftOffsetY}px, 0)`
    : undefined;
}

export function PlannedDishRow(props: PlannedDishRowProps) {
  const {
    item,
    index,
    isReadOnly,
    isSaving,
    isDragging = false,
    dragOffsetY = 0,
    shiftOffsetY = 0,
    isSettled = false,
    servingsError,
    onDragHandlePointerDown,
  } = props;
  const isTop = index === 0;
  const transform = buildRowTransform(isDragging, dragOffsetY, shiftOffsetY);

  return (
    <li
      data-planned-dish-id={item.id}
      style={transform ? { transform } : undefined}
      className={`${styles.queueRowCard} ${isTop ? styles.queueRowTop : ""} ${isDragging ? styles.draggingRow : ""} ${isSettled ? styles.settledRow : ""}`}
    >
      <div className={styles.rowHeader}>
        <span
          className={`${styles.orderBadge} ${isTop ? styles.orderBadgeTop : ""}`}
        >
          {`#${index + 1}`}
        </span>
        <div className={styles.rowTitleGroup}>
          <h3 className={styles.dishTitle}>{item.dishSnapshot.name}</h3>
          <OfflinePlannedBadge plannedDishId={item.id} />
        </div>
        {!isReadOnly ? (
          <span
            data-drag-handle=""
            aria-hidden="true"
            className={styles.dragHandle}
            onPointerDown={(event) => {
              if (!isSaving) onDragHandlePointerDown?.(item.id, event);
            }}
          >
            ⋮⋮
          </span>
        ) : null}
      </div>
      {isReadOnly ? (
        <p className={`${ui.captionText} ${styles.mutedText}`}>
          {`${item.servings} phần`}
        </p>
      ) : (
        <RowActions {...props} />
      )}
      {servingsError ? (
        <p role="alert" className={ui.actionAlert}>
          {servingsError}
        </p>
      ) : null}
    </li>
  );
}
