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
}

const ACTION_OPTIONS: ReadonlyArray<{
  readonly value: CheckInLotAction;
  readonly label: string;
}> = [
  { value: "REMAINING", label: "Còn" },
  { value: "USED_UP", label: "Hết" },
];

function CheckInLotRow({
  lot,
  selected,
  disabled,
  onSelect,
}: {
  lot: CheckInPreviewResponse["matchedOpenLots"][number]["lot"];
  selected: CheckInLotAction;
  disabled: boolean;
  onSelect: (lotId: string, action: CheckInLotAction) => void;
}) {
  return (
    <li className={`${ui.card} ${styles.row}`}>
      <div className={styles.lotInfo}>
        <p className={styles.lotName}>{lot.label}</p>
        <div className={styles.metaRow}>
          <span className={`${ui.captionText} ${ui.metaChip}`}>
            {STORAGE_ZONE_LABELS[lot.storageZone]}
          </span>
          <span className={`${ui.captionText} ${ui.metaChip}`}>
            {LOT_SIZE_LABELS[lot.lotSize]}
          </span>
        </div>
      </div>
      <div
        role="radiogroup"
        aria-label={lot.label}
        className={styles.segmentGroup}
      >
        {ACTION_OPTIONS.map((option) => {
          const isSelected = selected === option.value;
          return (
            <label
              key={option.value}
              className={`${styles.segmentOption} ${
                isSelected ? styles.segmentSelected : ""
              } ${disabled ? styles.segmentDisabled : ""}`}
            >
              <input
                type="radio"
                name={`checkin-lot-${lot.id}`}
                value={option.value}
                checked={isSelected}
                disabled={disabled}
                className={ui.srOnlyRadio}
                onChange={() => onSelect(lot.id, option.value)}
              />
              {isSelected ? (
                <span aria-hidden="true" className={styles.checkMark}>
                  ✓
                </span>
              ) : null}
              <span>{option.label}</span>
            </label>
          );
        })}
      </div>
    </li>
  );
}

export function CheckInLotChecklist({
  items,
  usedUpByLotId,
  disabled,
  onSelect,
}: CheckInLotChecklistProps) {
  return (
    <ul className={styles.list}>
      {items.map(({ lot }) => (
        <CheckInLotRow
          key={lot.id}
          lot={lot}
          selected={usedUpByLotId[lot.id] ? "USED_UP" : "REMAINING"}
          disabled={disabled}
          onSelect={onSelect}
        />
      ))}
    </ul>
  );
}
