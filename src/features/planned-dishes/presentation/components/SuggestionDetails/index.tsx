import type { SuggestionItemDto } from "@trinhquocthinh/contracts";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { formatDaysSinceCooked } from "../../../domain/marketSwapMeta";
import {
  getTopReasons,
  groupPrepMismatches,
} from "../../../domain/suggestionMeta";
import styles from "../plannedDishes.module.css";

function StatusIcon({ kind }: { kind: "ok" | "warn" | "bad" | "info" }) {
  const path =
    kind === "ok"
      ? "M5 13l4 4L19 7"
      : kind === "warn"
        ? "M12 8v5m0 4h.01M10.3 3.9L2.8 17a2 2 0 001.7 3h15a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"
        : kind === "bad"
          ? "M15 9l-6 6m0-6l6 6M12 22a10 10 0 100-20 10 10 0 000 20z"
          : "M12 16v-4m0-4h.01M12 22a10 10 0 100-20 10 10 0 000 20z";
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

function PrepFitDetails({ item }: { item: SuggestionItemDto }) {
  if (item.prepFitTier === "FITS_ALL") {
    return (
      <span className={`${styles.fitBadge} ${styles.fitAll}`}>
        <StatusIcon kind="ok" />
        <span>Hợp cả nhà</span>
      </span>
    );
  }
  if (item.prepFitTier === "ADJUSTABLE") {
    return (
      <>
        <span className={`${styles.fitBadge} ${styles.fitAdjustable}`}>
          <StatusIcon kind="warn" />
          <span>Chỉnh chút là hợp</span>
        </span>
        {item.prepAdjustmentTips.length > 0 ? (
          <ul className={styles.detailList}>
            {item.prepAdjustmentTips.map((tip) => (
              <li key={`${tip.tag}-${tip.tip}`}>{tip.tip}</li>
            ))}
          </ul>
        ) : null}
      </>
    );
  }
  if (item.prepFitTier === "MISMATCH") {
    const grouped = groupPrepMismatches(item.prepMismatches);
    const names = grouped.map((g) => g.displayName).join(", ");
    return (
      <>
        <span className={`${styles.fitBadge} ${styles.fitMismatch}`}>
          <StatusIcon kind="bad" />
          <span>{`Chưa hợp với ${names}`}</span>
        </span>
        {grouped.length > 0 ? (
          <ul className={styles.detailList}>
            {grouped.map((g) => (
              <li key={g.memberId}>
                {`${g.displayName}: ${g.missingLabels.join(", ")}`}
              </li>
            ))}
          </ul>
        ) : null}
      </>
    );
  }
  return (
    <span className={`${styles.fitBadge} ${styles.fitUntagged}`}>
      <StatusIcon kind="info" />
      <span>Chưa gắn nhãn</span>
    </span>
  );
}

export function DislikedToggle({
  includeDisliked,
  hiddenDislikedCount,
  showLabel,
  isDisabled = false,
  onToggle,
}: {
  includeDisliked: boolean;
  hiddenDislikedCount: number;
  showLabel: string;
  isDisabled?: boolean;
  onToggle: (next: boolean) => void;
}) {
  if (includeDisliked) {
    return (
      <button
        type="button"
        className={`${ui.secondaryControl} ${styles.controlLocked}`}
        aria-disabled={isDisabled}
        onClick={() => {
          if (!isDisabled) onToggle(false);
        }}
      >
        Ẩn món có người không ăn
      </button>
    );
  }
  if (hiddenDislikedCount <= 0) return null;
  return (
    <button
      type="button"
      className={`${ui.secondaryControl} ${styles.controlLocked}`}
      aria-disabled={isDisabled}
      onClick={() => {
        if (!isDisabled) onToggle(true);
      }}
    >
      {showLabel}
    </button>
  );
}

export function SuggestionDetails({
  item,
  showDaysSinceCooked = false,
}: {
  item: SuggestionItemDto;
  showDaysSinceCooked?: boolean;
}) {
  const reasons = getTopReasons(item.reasons);
  const missingLabels = item.missingIngredientsToBuy.map((i) => i.label);
  const dislikedNames = item.dislikedByMembers.map((m) => m.displayName);
  const daysSinceCooked = showDaysSinceCooked
    ? formatDaysSinceCooked(item.lastCookedDateHcm, reasons)
    : null;

  return (
    <>
      <PrepFitDetails item={item} />
      {reasons.length > 0 ? (
        <div className={styles.metaRow}>
          {reasons.map((reason) => (
            <span key={`${reason.code}-${reason.text}`} className={ui.metaChip}>
              {reason.text}
            </span>
          ))}
        </div>
      ) : null}
      {daysSinceCooked ? (
        <p className={`${ui.captionText} ${styles.mutedText}`}>
          {daysSinceCooked}
        </p>
      ) : null}
      {missingLabels.length > 0 ? (
        <p className={`${ui.captionText} ${styles.mutedText}`}>
          {`Cần mua: ${missingLabels.join(", ")}`}
        </p>
      ) : null}
      {item.hasDislikedMember && dislikedNames.length > 0 ? (
        <span className={styles.dislikedStrip}>
          <StatusIcon kind="warn" />
          <span>{`Không ăn: ${dislikedNames.join(", ")}`}</span>
        </span>
      ) : null}
    </>
  );
}
