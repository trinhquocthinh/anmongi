import type { PantryLotDto } from "@trinhquocthinh/contracts";
import { InlineErrorAlert } from "../../../../../shared/components/QueryFeedback";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { PantryLotCard } from "../PantryLotCard";
import styles from "../pantry.module.css";

const MAX_USE_SOON_ITEMS = 5;

export interface UseSoonStripProps {
  items: readonly PantryLotDto[];
  overflowCount: number;
  todayIso: string;
  onViewAll: () => void;
  error?: unknown;
  onRetry?: () => void;
}

export function UseSoonStrip({
  items,
  overflowCount,
  todayIso,
  onViewAll,
  error,
  onRetry,
}: UseSoonStripProps) {
  const visibleItems = items.slice(0, MAX_USE_SOON_ITEMS);
  if (visibleItems.length === 0 && !error) {
    return null;
  }

  return (
    <section
      className={`${ui.card} ${styles.useSoonStrip}`}
      aria-label="Cần dùng sớm"
    >
      <h2 className={styles.sectionHeading}>Cần dùng sớm</h2>
      {error ? (
        <InlineErrorAlert error={error} {...(onRetry ? { onRetry } : {})} />
      ) : null}
      {visibleItems.length > 0 ? (
        <div className={styles.list}>
          {visibleItems.map((lot) => (
            <PantryLotCard key={lot.id} lot={lot} todayIso={todayIso} />
          ))}
        </div>
      ) : null}
      {overflowCount > 0 ? (
        <button
          type="button"
          className={ui.secondaryControl}
          onClick={onViewAll}
        >
          {`+${overflowCount} lô khác`}
        </button>
      ) : null}
    </section>
  );
}
