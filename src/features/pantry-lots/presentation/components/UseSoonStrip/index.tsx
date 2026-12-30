import type { PantryLotDto } from "@trinhquocthinh/contracts";
import { useId, useState } from "react";
import { InlineErrorAlert } from "../../../../../shared/components/QueryFeedback";
import { PantryLotCard } from "../PantryLotCard";
import styles from "../pantry.module.css";

const MAX_USE_SOON_ITEMS = 5;

export interface UseSoonStripProps {
  items: readonly PantryLotDto[];
  overflowCount: number;
  todayIso: string;
  onViewAll: () => void;
  onSelectLot?: (lot: PantryLotDto) => void;
  error?: unknown;
  onRetry?: () => void;
}

function ClockBadgeIcon() {
  return (
    <span className={styles.trayIconBox} aria-hidden="true">
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    </span>
  );
}

function TrayHeader({
  visibleCount,
  overflowCount,
  isExpanded,
  contentId,
  onToggle,
  onViewAll,
}: {
  visibleCount: number;
  overflowCount: number;
  isExpanded: boolean;
  contentId: string;
  onToggle: () => void;
  onViewAll: () => void;
}) {
  return (
    <div className={styles.trayHeader}>
      <button
        type="button"
        className={styles.trayToggleButton}
        aria-expanded={isExpanded}
        aria-controls={contentId}
        onClick={onToggle}
      >
        <span className={styles.trayTitleGroup}>
          <ClockBadgeIcon />
          <h2 className={styles.shelfHeadingPriority}>Cần dùng sớm</h2>
        </span>
        <span className={styles.trayToggleRight}>
          {visibleCount > 0 ? (
            <span className={styles.trayCountPill}>
              {`${visibleCount} / ${MAX_USE_SOON_ITEMS} ô`}
            </span>
          ) : null}
          <span
            aria-hidden="true"
            className={`${styles.trayChevron} ${
              isExpanded ? styles.trayChevronOpen : ""
            }`}
          >
            ▾
          </span>
        </span>
      </button>
      {overflowCount > 0 ? (
        <div className={styles.trayMetaActions}>
          <button
            type="button"
            className={styles.overflowButton}
            onClick={onViewAll}
          >
            {`+${overflowCount} nguyên liệu khác`}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function UseSoonStrip({
  items,
  overflowCount,
  todayIso,
  onViewAll,
  onSelectLot,
  error,
  onRetry,
}: UseSoonStripProps) {
  const [isMobileExpanded, setIsMobileExpanded] = useState(false);
  const contentId = useId();
  const visibleItems = items.slice(0, MAX_USE_SOON_ITEMS);
  if (visibleItems.length === 0 && !error) {
    return null;
  }

  return (
    <section className={styles.priorityShelfBox} aria-label="Cần dùng sớm">
      <div className={styles.fridgeLedWarm} aria-hidden="true" />
      <TrayHeader
        visibleCount={visibleItems.length}
        overflowCount={overflowCount}
        isExpanded={isMobileExpanded}
        contentId={contentId}
        onToggle={() => setIsMobileExpanded((prev) => !prev)}
        onViewAll={onViewAll}
      />
      <div
        id={contentId}
        className={`${styles.useSoonCollapsible} ${
          isMobileExpanded ? styles.useSoonCollapsibleOpen : ""
        }`}
      >
        {error ? (
          <InlineErrorAlert error={error} {...(onRetry ? { onRetry } : {})} />
        ) : null}
        {visibleItems.length > 0 ? (
          <div
            className={styles.useSoonGrid}
            tabIndex={onSelectLot ? undefined : 0}
            role="group"
            aria-label="Các nguyên liệu cần dùng sớm"
          >
            {visibleItems.map((lot) => (
              <PantryLotCard
                key={lot.id}
                lot={lot}
                todayIso={todayIso}
                variant="compact"
                onSelect={onSelectLot}
              />
            ))}
          </div>
        ) : null}
        <div className={styles.glassShelf} aria-hidden="true" />
      </div>
    </section>
  );
}
