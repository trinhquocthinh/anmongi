import type { RefObject } from "react";
import { BottomSheet } from "../../../../../shared/components/BottomSheet";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import type { PlannedDishConflictState } from "../../../application/plannedDishCommands";
import styles from "../../components/plannedDishes.module.css";

interface PlannedDishConflictSheetProps {
  conflict: PlannedDishConflictState | null;
  isSaving: boolean;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onRetry: () => void;
  onDismiss: () => void;
}

export function PlannedDishConflictSheet({
  conflict,
  isSaving,
  fallbackFocusRef,
  onRetry,
  onDismiss,
}: PlannedDishConflictSheetProps) {
  const dishName =
    conflict?.currentPlannedDish.dishSnapshot?.name ??
    conflict?.fallbackDishName ??
    "";
  const latestServings = conflict?.currentPlannedDish.servings;
  const intendedLabel =
    conflict?.intendedAction.type === "servings"
      ? `Đổi thành ${conflict.intendedAction.servings} phần`
      : conflict?.intendedAction.type === "swap"
        ? `Đổi sang ${conflict.intendedAction.replacementDishName}`
        : "Gỡ khỏi Món sắp nấu";

  return (
    <BottomSheet
      open={conflict !== null}
      title="Món vừa thay đổi trên thiết bị khác"
      preventClose={isSaving}
      fallbackFocusRef={fallbackFocusRef}
      onClose={onDismiss}
    >
      <div className={styles.conflictBody}>
        <p className={styles.dishTitle}>{dishName}</p>
        {latestServings !== undefined ? (
          <p className={styles.mutedText}>
            {`Bản mới nhất hiện có: ${latestServings} phần.`}
          </p>
        ) : null}
        <p
          className={styles.mutedText}
        >{`Thao tác bạn định làm: ${intendedLabel}.`}</p>
        <div className={styles.sheetActions}>
          <button
            type="button"
            className={ui.secondaryControl}
            aria-disabled={isSaving}
            onClick={() => {
              if (!isSaving) onRetry();
            }}
          >
            Thử lại
          </button>
          <button
            type="button"
            className={ui.secondaryControl}
            disabled={isSaving}
            onClick={onDismiss}
          >
            Giữ bản mới nhất
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
