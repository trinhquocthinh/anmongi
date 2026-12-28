import type { PlannedDishDto } from "@trinhquocthinh/contracts";
import type { PointerEvent } from "react";
import { Link } from "react-router";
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
  onDragHandlePointerDown?: (
    dishId: string,
    event: PointerEvent<HTMLSpanElement>,
  ) => void;
}

function ServingsStepper({
  item,
  isSaving,
  onChangeServings,
}: {
  item: PlannedDishDto;
  isSaving: boolean;
  onChangeServings: (item: PlannedDishDto, nextServings: number) => void;
}) {
  const dishName = item.dishSnapshot.name;
  const canDecrease = item.servings > 1;
  return (
    <div className={styles.stepperGroup}>
      <button
        type="button"
        className={`${styles.stepperButton} ${styles.controlLocked}`}
        aria-label={`Giảm số phần ${dishName}`}
        aria-disabled={isSaving || !canDecrease}
        onClick={() => {
          if (!isSaving && canDecrease) {
            onChangeServings(item, item.servings - 1);
          }
        }}
      >
        −
      </button>
      <span className={styles.servingsValue}>{`${item.servings} phần`}</span>
      <button
        type="button"
        className={`${styles.stepperButton} ${styles.controlLocked}`}
        aria-label={`Tăng số phần ${dishName}`}
        aria-disabled={isSaving}
        onClick={() => {
          if (!isSaving) onChangeServings(item, item.servings + 1);
        }}
      >
        +
      </button>
    </div>
  );
}

function MoveButtons({
  item,
  index,
  totalCount,
  isSaving,
  onMoveUp,
  onMoveDown,
}: {
  item: PlannedDishDto;
  index: number;
  totalCount: number;
  isSaving: boolean;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
}) {
  const dishName = item.dishSnapshot.name;
  return (
    <div className={styles.moveGroup}>
      <button
        type="button"
        data-move-up={item.id}
        className={`${styles.rowIconBtn} ${styles.controlLocked}`}
        aria-label={`Đưa ${dishName} lên`}
        disabled={index === 0}
        aria-disabled={isSaving || index === 0}
        onClick={() => {
          if (!isSaving && index > 0) onMoveUp(index);
        }}
      >
        ↑
      </button>
      <button
        type="button"
        data-move-down={item.id}
        className={`${styles.rowIconBtn} ${styles.controlLocked}`}
        aria-label={`Đưa ${dishName} xuống`}
        disabled={index >= totalCount - 1}
        aria-disabled={isSaving || index >= totalCount - 1}
        onClick={() => {
          if (!isSaving && index < totalCount - 1) onMoveDown(index);
        }}
      >
        ↓
      </button>
    </div>
  );
}

type RowActionsProps = Omit<
  PlannedDishRowProps,
  | "isReadOnly"
  | "isDragging"
  | "dragOffsetY"
  | "shiftOffsetY"
  | "isSettled"
  | "servingsError"
  | "onDragHandlePointerDown"
>;

function RowActions(props: RowActionsProps) {
  const { item, index, totalCount, isSaving, onRemove, onSwap } = props;
  const dishName = item.dishSnapshot.name;
  return (
    <div className={styles.rowControls}>
      <ServingsStepper
        item={item}
        isSaving={isSaving}
        onChangeServings={props.onChangeServings}
      />
      <div className={styles.actionCluster}>
        <MoveButtons
          item={item}
          index={index}
          totalCount={totalCount}
          isSaving={isSaving}
          onMoveUp={props.onMoveUp}
          onMoveDown={props.onMoveDown}
        />
        {onSwap ? (
          <button
            type="button"
            className={`${styles.rowSecondaryBtn} ${styles.controlLocked}`}
            aria-label={`Đổi món ${dishName}`}
            aria-disabled={isSaving}
            onClick={() => {
              if (!isSaving) onSwap(item);
            }}
          >
            Đổi món
          </button>
        ) : null}
        <Link
          to={`/check-in/${item.id}`}
          className={styles.rowCheckInLink}
          aria-label={`Check-in ${dishName}`}
        >
          Check-in
        </Link>
        <button
          type="button"
          className={`${styles.rowRemoveBtn} ${styles.controlLocked}`}
          aria-label={`Gỡ ${dishName}`}
          aria-disabled={isSaving}
          onClick={() => {
            if (!isSaving) onRemove(item);
          }}
        >
          Gỡ
        </button>
      </div>
    </div>
  );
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
