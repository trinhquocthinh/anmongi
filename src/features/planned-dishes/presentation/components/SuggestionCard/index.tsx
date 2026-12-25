import type { SuggestionItemDto } from "@trinhquocthinh/contracts";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import {
  findCookMethodLabel,
  getDishRoleLabel,
  getTopReasons,
  groupPrepMismatches,
} from "../../../domain/suggestionMeta";
import styles from "../plannedDishes.module.css";

interface SuggestionCardProps {
  item: SuggestionItemDto;
  isReadOnly: boolean;
  isAddLocked: boolean;
  queueFullNoticeId: string | undefined;
  onAdd: (dishId: string, dishName: string) => void;
}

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

export function SuggestionCard({
  item,
  isReadOnly,
  isAddLocked,
  queueFullNoticeId,
  onAdd,
}: SuggestionCardProps) {
  const cookLabel = findCookMethodLabel(item.dish.cookMethod);
  const reasons = getTopReasons(item.reasons);
  const missingLabels = item.missingIngredientsToBuy.map((i) => i.label);
  const dislikedNames = item.dislikedByMembers.map((m) => m.displayName);

  return (
    <article className={ui.card}>
      <h3 className={styles.dishTitle}>{item.dish.name}</h3>
      <div className={styles.metaRow}>
        <span className={ui.metaChip}>{getDishRoleLabel(item.dish.role)}</span>
        {cookLabel ? <span className={ui.metaChip}>{cookLabel}</span> : null}
      </div>
      <PrepFitDetails item={item} />
      <div className={styles.metaRow}>
        {reasons.map((reason) => (
          <span key={`${reason.code}-${reason.text}`} className={ui.metaChip}>
            {reason.text}
          </span>
        ))}
      </div>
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
      {!isReadOnly ? (
        <button
          type="button"
          className={`${ui.secondaryControl} ${styles.controlLocked}`}
          aria-label={`Thêm ${item.dish.name} vào Món sắp nấu`}
          aria-disabled={isAddLocked}
          aria-describedby={queueFullNoticeId}
          onClick={() => {
            if (!isAddLocked) onAdd(item.dish.id, item.dish.name);
          }}
        >
          + Thêm vào Món sắp nấu
        </button>
      ) : null}
    </article>
  );
}
