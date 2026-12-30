import type { PantryLotDto } from "@trinhquocthinh/contracts";
import { BottomSheet } from "../../../../../shared/components/BottomSheet";
import { getIngredientIconSrc } from "../../../../../shared/constants/ingredientIcons";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import {
  getLotStatusBadge,
  LOT_SIZE_LABELS,
  PANTRY_DISCLAIMER_TEXT,
  STORAGE_ZONE_LABELS,
} from "../../../domain/pantryLabels";
import styles from "../pantry.module.css";

interface LotDetailSheetProps {
  lot: PantryLotDto | null;
  todayIso: string;
  onClose: () => void;
}

export function LotDetailSheet({
  lot,
  todayIso,
  onClose,
}: LotDetailSheetProps) {
  if (!lot) return null;
  const badge = getLotStatusBadge(lot.derivedStatus, lot.reviewDate, todayIso);
  const iconSrc = getIngredientIconSrc(
    lot.ingredientId,
    lot.categoryCode,
    lot.label,
    { spoiled: lot.derivedStatus === "REVIEW" },
  );
  const toneClass =
    badge.tone === "useSoon"
      ? styles.badgeUseSoon
      : badge.tone === "review"
        ? styles.badgeReview
        : styles.badgeStored;
  const zoneClass =
    lot.storageZone === "FREEZER" ? styles.zoneChipFreezer : styles.zoneChip;

  return (
    <BottomSheet
      open={true}
      title={lot.label}
      desktopVariant="modal"
      onClose={onClose}
    >
      <div className={styles.detailBody}>
        <div className={styles.detailHero}>
          <div className={styles.detailIconBox}>
            <img
              src={iconSrc}
              alt=""
              aria-hidden="true"
              width={64}
              height={64}
              className={styles.detailIconImg}
            />
          </div>
          <div className={styles.detailMeta}>
            <div className={styles.chipRow}>
              <span className={`${zoneClass} ${ui.captionText}`}>
                {STORAGE_ZONE_LABELS[lot.storageZone]}
              </span>
              <span className={`${styles.sizeChip} ${ui.captionText}`}>
                {LOT_SIZE_LABELS[lot.lotSize]}
              </span>
            </div>
            <span className={`${styles.badge} ${ui.captionText} ${toneClass}`}>
              {badge.text}
            </span>
          </div>
        </div>
        <p className={styles.detailDisclaimer}>{PANTRY_DISCLAIMER_TEXT}</p>
      </div>
    </BottomSheet>
  );
}
