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
  dropIndicator?: "before" | "after" | null;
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
        className={`${ui.secondaryControl} ${styles.iconButton} ${styles.controlLocked}`}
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
        className={`${ui.secondaryControl} ${styles.iconButton} ${styles.controlLocked}`}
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
        className={`${ui.secondaryControl} ${styles.iconButton} ${styles.controlLocked}`}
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
        className={`${ui.secondaryControl} ${styles.iconButton} ${styles.controlLocked}`}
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
  | "dropIndicator"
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
      <MoveButtons
        item={item}
        index={index}
        totalCount={totalCount}
        isSaving={isSaving}
        onMoveUp={props.onMoveUp}
        onMoveDown={props.onMoveDown}
      />
      <Link
        to={`/check-in/${item.id}`}
        className={ui.secondaryControl}
        aria-label={`Check-in ${dishName}`}
      >
        Check-in
      </Link>
      {onSwap ? (
        <button
          type="button"
          className={`${ui.secondaryControl} ${styles.controlLocked}`}
          aria-label={`Đổi món ${dishName}`}
          aria-disabled={isSaving}
          onClick={() => {
            if (!isSaving) onSwap(item);
          }}
        >
          Đổi món
        </button>
      ) : null}
      <button
        type="button"
        className={`${ui.secondaryControl} ${styles.controlLocked}`}
        aria-label={`Gỡ ${dishName}`}
        aria-disabled={isSaving}
        onClick={() => {
          if (!isSaving) onRemove(item);
        }}
      >
        Gỡ
      </button>
    </div>
  );
}

export function PlannedDishRow(props: PlannedDishRowProps) {
  const {
    item,
    index,
    isReadOnly,
    isSaving,
    isDragging,
    dropIndicator,
    servingsError,
    onDragHandlePointerDown,
  } = props;
  const dropClass =
    dropIndicator === "before"
      ? styles.dropBefore
      : dropIndicator === "after"
        ? styles.dropAfter
        : "";

  return (
    <li
      data-planned-dish-id={item.id}
      className={`${ui.card} ${isDragging ? styles.draggingRow : ""} ${dropClass}`}
    >
      <div className={styles.rowHeader}>
        <span className={styles.orderBadge}>{index + 1}</span>
        <h3 className={styles.dishTitle}>{item.dishSnapshot.name}</h3>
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
