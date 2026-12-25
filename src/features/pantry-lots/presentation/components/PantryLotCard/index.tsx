import type { PantryLotDto } from "@trinhquocthinh/contracts";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import {
  getLotStatusBadge,
  LOT_SIZE_LABELS,
  STORAGE_ZONE_LABELS,
  type LotStatusBadge,
} from "../../../domain/pantryLabels";
import styles from "../pantry.module.css";

interface PantryLotCardProps {
  lot: PantryLotDto;
  todayIso: string;
}

function StatusIcon({ icon }: { icon: LotStatusBadge["icon"] }) {
  if (icon === "clock") {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
        className={styles.badgeIcon}
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (icon === "eye") {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
        className={styles.badgeIcon}
      >
        <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
        <circle cx="12" cy="12" r="2.5" />
      </svg>
    );
  }
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
      className={styles.badgeIcon}
    >
      <path d="M4 7h16v12H4z" strokeLinejoin="round" />
      <path d="M3 4h18v3H3z" strokeLinejoin="round" />
      <path d="M10 12h4" strokeLinecap="round" />
    </svg>
  );
}

const BADGE_CLASS_BY_TONE: Readonly<
  Record<LotStatusBadge["tone"], string | undefined>
> = {
  stored: styles.badgeStored,
  useSoon: styles.badgeUseSoon,
  review: styles.badgeReview,
};

export function PantryLotCard({ lot, todayIso }: PantryLotCardProps) {
  const badge = getLotStatusBadge(lot.derivedStatus, lot.reviewDate, todayIso);
  const toneClass = BADGE_CLASS_BY_TONE[badge.tone] ?? "";

  return (
    <article className={ui.card}>
      <p className={styles.lotName}>{lot.label}</p>
      <div className={styles.chipRow}>
        <span className={`${ui.metaChip} ${ui.captionText}`}>
          {STORAGE_ZONE_LABELS[lot.storageZone]}
        </span>
        <span className={`${ui.metaChip} ${ui.captionText}`}>
          {LOT_SIZE_LABELS[lot.lotSize]}
        </span>
      </div>
      <span className={`${styles.badge} ${ui.captionText} ${toneClass}`}>
        <StatusIcon icon={badge.icon} />
        <span>{badge.text}</span>
      </span>
    </article>
  );
}
