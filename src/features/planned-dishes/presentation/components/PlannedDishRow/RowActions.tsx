import type { PlannedDishDto } from "@trinhquocthinh/contracts";
import type { PlannedDishRowProps } from "./index";
import styles from "../plannedDishes.module.css";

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

export function RowActions(props: RowActionsProps) {
  const { item, isSaving } = props;
  return (
    <div className={styles.rowControls}>
      <ServingsStepper
        item={item}
        isSaving={isSaving}
        onChangeServings={props.onChangeServings}
      />
      <ActionCluster {...props} />
    </div>
  );
}

function ActionCluster(props: RowActionsProps) {
  const { item, index, totalCount, isSaving, onRemove, onSwap, onCheckIn } =
    props;
  const dishName = item.dishSnapshot.name;
  return (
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
      {onCheckIn ? (
        <button
          type="button"
          className={styles.rowCheckInLink}
          aria-label={`Check-in ${dishName}`}
          aria-disabled={isSaving}
          onClick={() => {
            if (!isSaving) onCheckIn(item);
          }}
        >
          Check-in
        </button>
      ) : null}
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
  );
}
