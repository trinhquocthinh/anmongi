import type { PantryLotDto } from "@trinhquocthinh/contracts";
import { getIngredientIconSrc } from "../../../../../shared/constants/ingredientIcons";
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
  variant?: "default" | "compact";
  onSelect?: ((lot: PantryLotDto) => void) | undefined;
}

function StatusIcon({ icon }: { icon: LotStatusBadge["icon"] }) {
  if (icon === "clock") {
    return (
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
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
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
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
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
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

const TILE_RING_BY_TONE: Readonly<
  Record<LotStatusBadge["tone"], string | undefined>
> = {
  stored: styles.fridgeTileStored,
  useSoon: styles.fridgeTileUseSoon,
  review: styles.fridgeTileReview,
};

function LotTileContent({
  lot,
  iconSrc,
  badge,
  toneClass,
  compact,
}: {
  lot: PantryLotDto;
  iconSrc: string;
  badge: LotStatusBadge;
  toneClass: string;
  compact: boolean;
}) {
  return (
    <>
      <div className={styles.fridgeIconBox}>
        <img
          src={iconSrc}
          alt=""
          aria-hidden="true"
          width={compact ? 42 : 46}
          height={compact ? 42 : 46}
          loading="lazy"
          decoding="async"
          className={compact ? styles.fridgeIconCompact : styles.fridgeIcon}
        />
      </div>
      <div className={styles.fridgeItemBody}>
        <div className={styles.fridgeItemHeader}>
          <p className={styles.fridgeItemName}>{lot.label}</p>
          <span className={styles.fridgeItemMeta}>
            {compact
              ? `${STORAGE_ZONE_LABELS[lot.storageZone]} · ${LOT_SIZE_LABELS[lot.lotSize]}`
              : LOT_SIZE_LABELS[lot.lotSize]}
          </span>
        </div>
        <span className={`${styles.badge} ${toneClass}`}>
          <StatusIcon icon={badge.icon} />
          <span className={styles.badgeText}>{badge.text}</span>
        </span>
      </div>
    </>
  );
}

export function PantryLotCard({
  lot,
  todayIso,
  variant = "default",
  onSelect,
}: PantryLotCardProps) {
  const badge = getLotStatusBadge(lot.derivedStatus, lot.reviewDate, todayIso);
  const toneClass = BADGE_CLASS_BY_TONE[badge.tone] ?? "";
  const ringClass = TILE_RING_BY_TONE[badge.tone] ?? "";
  const iconSrc = getIngredientIconSrc(
    lot.ingredientId,
    lot.categoryCode,
    lot.label,
    { spoiled: lot.derivedStatus === "REVIEW" },
  );
  const compact = variant === "compact";

  return (
    <article
      className={`${styles.fridgeTile} ${compact ? styles.fridgeTileCompact : ""} ${ringClass}`}
    >
      {onSelect ? (
        <button
          type="button"
          className={styles.fridgeTileButton}
          onClick={() => onSelect(lot)}
        >
          <LotTileContent
            lot={lot}
            iconSrc={iconSrc}
            badge={badge}
            toneClass={toneClass}
            compact={compact}
          />
        </button>
      ) : (
        <div className={styles.fridgeTileButton}>
          <LotTileContent
            lot={lot}
            iconSrc={iconSrc}
            badge={badge}
            toneClass={toneClass}
            compact={compact}
          />
        </div>
      )}
    </article>
  );
}
