import type { PantryLotDto } from "@trinhquocthinh/contracts";
import { useState, type RefObject } from "react";
import {
  CardListSkeleton,
  InlineErrorAlert,
} from "../../../../../shared/components/QueryFeedback";
import {
  PANTRY_DISCLAIMER_TEXT,
  STORAGE_ZONE_LABELS,
} from "../../../domain/pantryLabels";
import styles from "../../components/pantry.module.css";
import { FridgeView, type ZoneFilter } from "./FridgeView";

const ZONE_FILTERS: readonly ZoneFilter[] = [
  "ALL",
  "CHILLER",
  "FREEZER",
  "PANTRY_AMBIENT",
];

function getFilterLabel(
  zone: ZoneFilter,
  lots: readonly PantryLotDto[],
): string {
  const count =
    zone === "ALL"
      ? lots.length
      : lots.filter((lot) => lot.storageZone === zone).length;
  const label = zone === "ALL" ? "Tất cả" : STORAGE_ZONE_LABELS[zone];
  return `${label} (${count})`;
}

function ZoneFilterBar({
  lots,
  activeZone,
  onSelectZone,
}: {
  lots: readonly PantryLotDto[];
  activeZone: ZoneFilter;
  onSelectZone: (zone: ZoneFilter) => void;
}) {
  return (
    <div
      className={styles.filterRow}
      role="tablist"
      aria-label="Lọc theo ngăn tủ"
    >
      {ZONE_FILTERS.map((zone) => {
        const selected = activeZone === zone;
        return (
          <button
            key={zone}
            type="button"
            role="tab"
            aria-selected={selected}
            className={
              selected
                ? `${styles.filterChip} ${styles.filterChipActive}`
                : styles.filterChip
            }
            onClick={() => onSelectZone(zone)}
          >
            {getFilterLabel(zone, lots)}
          </button>
        );
      })}
    </div>
  );
}

function PantryEmptyState({
  isReadOnly,
  onAddFirst,
}: {
  isReadOnly: boolean;
  onAddFirst: () => void;
}) {
  return (
    <div className={styles.emptyState}>
      <div className={styles.emptyIconWrap}>
        <svg
          width="64"
          height="64"
          viewBox="0 0 72 72"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <rect x="16" y="10" width="40" height="52" rx="8" />
          <line x1="16" y1="32" x2="56" y2="32" />
          <line x1="24" y1="20" x2="24" y2="26" strokeLinecap="round" />
          <line x1="24" y1="40" x2="24" y2="50" strokeLinecap="round" />
        </svg>
      </div>
      <p className={`${styles.emptyText} ${styles.mutedText}`}>
        Tủ bếp chưa ghi nguyên liệu nào — sau khi đi chợ bấm &apos;Cất tất
        cả&apos; hoặc cất lẻ đồ khuyến mãi để app nhắc dùng sớm nhé.
      </p>
      {!isReadOnly ? (
        <button
          type="button"
          className={styles.primaryButton}
          onClick={onAddFirst}
        >
          + Cất đồ đầu tiên
        </button>
      ) : null}
      <p className={styles.disclaimerRow}>{PANTRY_DISCLAIMER_TEXT}</p>
    </div>
  );
}

export function AllOpenLotsSection({
  lots,
  isLoading,
  error,
  todayIso,
  isReadOnly,
  headingRef,
  onRetry,
  onOpenAdd,
  onSelectLot,
}: {
  lots: readonly PantryLotDto[] | null;
  isLoading: boolean;
  error: unknown;
  todayIso: string;
  isReadOnly: boolean;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onRetry: () => void;
  onOpenAdd: () => void;
  onSelectLot: (lot: PantryLotDto) => void;
}) {
  const [activeZone, setActiveZone] = useState<ZoneFilter>("ALL");

  if (isLoading) return <CardListSkeleton count={3} label="Đang tải Tủ lạnh" />;
  if (error && lots === null) {
    return <InlineErrorAlert error={error} onRetry={onRetry} />;
  }
  if (lots !== null && lots.length === 0) {
    return <PantryEmptyState isReadOnly={isReadOnly} onAddFirst={onOpenAdd} />;
  }

  const allLots = lots ?? [];

  return (
    <section className={styles.section}>
      <div className={styles.sectionHeaderRow}>
        <h2 ref={headingRef} tabIndex={-1} className={styles.sectionHeading}>
          Tất cả nguyên liệu đang mở
        </h2>
        <ZoneFilterBar
          lots={allLots}
          activeZone={activeZone}
          onSelectZone={setActiveZone}
        />
      </div>
      {error ? <InlineErrorAlert error={error} onRetry={onRetry} /> : null}
      <FridgeView
        lots={allLots}
        activeZone={activeZone}
        todayIso={todayIso}
        isReadOnly={isReadOnly}
        onOpenAdd={onOpenAdd}
        onSelectLot={onSelectLot}
      />
    </section>
  );
}
