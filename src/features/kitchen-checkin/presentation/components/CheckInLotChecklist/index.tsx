import type { CheckInPreviewResponse } from "@trinhquocthinh/contracts";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import {
  LOT_SIZE_LABELS,
  STORAGE_ZONE_LABELS,
} from "../../../../pantry-lots/domain/pantryLabels";
import type { CheckInLotAction } from "../../../application/usePlannedDishCheckIn";
import styles from "./CheckInLotChecklist.module.css";

interface CheckInLotChecklistProps {
  items: CheckInPreviewResponse["matchedOpenLots"];
  usedUpByLotId: Readonly<Record<string, boolean>>;
  disabled: boolean;
  onSelect: (lotId: string, action: CheckInLotAction) => void;
  onResetAll?: () => void;
}

function CheckInLotRow({
  lot,
  isUsedUp,
  disabled,
  onToggle,
}: {
  lot: CheckInPreviewResponse["matchedOpenLots"][number]["lot"];
  isUsedUp: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const metaText = `${STORAGE_ZONE_LABELS[lot.storageZone]} · ${LOT_SIZE_LABELS[lot.lotSize]}`;

  return (
    <li className={styles.item}>
      <button
        type="button"
        role="checkbox"
        aria-checked={isUsedUp}
        aria-label={`${lot.label} — ${isUsedUp ? "Đã hết" : "Còn"}`}
        disabled={disabled}
        className={`${styles.rowButton} ${
          isUsedUp ? styles.rowButtonUsedUp : ""
        }`}
        onClick={onToggle}
      >
        <span className={styles.rowLeft}>
          <span
            aria-hidden="true"
            className={`${styles.checkCircle} ${
              isUsedUp ? styles.checkCircleUsedUp : ""
            }`}
          >
            {isUsedUp ? "✓" : ""}
          </span>
          <span className={styles.lotInfo}>
            <span className={styles.lotName}>{lot.label}</span>
            <span className={`${ui.captionText} ${styles.lotMeta}`}>
              {metaText}
            </span>
          </span>
        </span>
        <span
          aria-hidden="true"
          className={`${styles.statusPill} ${
            isUsedUp ? styles.statusPillUsedUp : styles.statusPillRemaining
          }`}
        >
          {isUsedUp ? "Đã hết" : "Còn"}
        </span>
      </button>
    </li>
  );
}

export function CheckInLotChecklist({
  items,
  usedUpByLotId,
  disabled,
  onSelect,
  onResetAll,
}: CheckInLotChecklistProps) {
  const usedUpCount = items.filter(({ lot }) => usedUpByLotId[lot.id]).length;

  return (
    <div className={styles.wrapper}>
      <div className={styles.toolbar}>
        <span className={styles.counterText}>
          {`Đã chọn hết: ${usedUpCount} / ${items.length} lô`}
        </span>
        {onResetAll ? (
          <button
            type="button"
            className={styles.resetButton}
            disabled={disabled || usedUpCount === 0}
            onClick={onResetAll}
          >
            Đặt lại tất cả Còn
          </button>
        ) : null}
      </div>
      <ul className={styles.list}>
        {items.map(({ lot }) => {
          const isUsedUp = Boolean(usedUpByLotId[lot.id]);
          return (
            <CheckInLotRow
              key={lot.id}
              lot={lot}
              isUsedUp={isUsedUp}
              disabled={disabled}
              onToggle={() =>
                onSelect(lot.id, isUsedUp ? "REMAINING" : "USED_UP")
              }
            />
          );
        })}
      </ul>
    </div>
  );
}
