import type { PantryLotDto } from "@trinhquocthinh/contracts";
import type { RefObject } from "react";
import {
  CardListSkeleton,
  InlineErrorAlert,
} from "../../../../../shared/components/QueryFeedback";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import styles from "../../components/pantry.module.css";
import { PantryLotCard } from "../../components/PantryLotCard";

function PantryEmptyState({
  isReadOnly,
  onAddFirst,
}: {
  isReadOnly: boolean;
  onAddFirst: () => void;
}) {
  return (
    <div className={`${ui.card} ${styles.emptyState}`}>
      <svg
        width="72"
        height="72"
        viewBox="0 0 72 72"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        <rect x="16" y="10" width="40" height="52" rx="6" />
        <line x1="16" y1="32" x2="56" y2="32" />
        <line x1="24" y1="20" x2="24" y2="26" strokeLinecap="round" />
        <line x1="24" y1="40" x2="24" y2="50" strokeLinecap="round" />
      </svg>
      <p className={`${styles.emptyText} ${styles.mutedText}`}>
        Tủ bếp chưa ghi lô nào — sau khi đi chợ bấm &apos;Cất tất cả&apos; hoặc
        cất lẻ đồ khuyến mãi để app nhắc dùng sớm nhé.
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
}: {
  lots: readonly PantryLotDto[] | null;
  isLoading: boolean;
  error: unknown;
  todayIso: string;
  isReadOnly: boolean;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onRetry: () => void;
  onOpenAdd: () => void;
}) {
  if (isLoading) return <CardListSkeleton count={3} label="Đang tải Bếp nhà" />;
  if (error && lots === null) {
    return <InlineErrorAlert error={error} onRetry={onRetry} />;
  }
  if (lots !== null && lots.length === 0) {
    return <PantryEmptyState isReadOnly={isReadOnly} onAddFirst={onOpenAdd} />;
  }
  return (
    <section className={styles.section}>
      <h2 ref={headingRef} tabIndex={-1} className={styles.sectionHeading}>
        Tất cả lô đang mở
      </h2>
      {error ? <InlineErrorAlert error={error} onRetry={onRetry} /> : null}
      <div className={styles.list}>
        {(lots ?? []).map((lot) => (
          <PantryLotCard key={lot.id} lot={lot} todayIso={todayIso} />
        ))}
      </div>
    </section>
  );
}
