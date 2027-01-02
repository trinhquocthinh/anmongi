import type { PantryLotDto } from "@trinhquocthinh/contracts";
import { InlineErrorAlert } from "../../../../../shared/components/QueryFeedback";
import { getIngredientIconSrc } from "../../../../../shared/constants/ingredientIcons";
import {
  getLotStatusBadge,
  PANTRY_DISCLAIMER_TEXT,
} from "../../../../pantry-lots/domain/pantryLabels";
import styles from "../kitchenToday.module.css";
import { FridgeIcon } from "../TodayIcons";

const MAX_USE_SOON_ITEMS = 4;

export interface TodayUseSoonTrayProps {
  items: readonly PantryLotDto[];
  overflowCount: number;
  todayIso: string;
  error?: unknown;
  onRetry?: () => void;
  onViewAll: () => void;
}

function UseSoonItemCard({
  lot,
  todayIso,
}: {
  lot: PantryLotDto;
  todayIso: string;
}) {
  const badge = getLotStatusBadge(lot.derivedStatus, lot.reviewDate, todayIso);
  const iconSrc = getIngredientIconSrc(
    lot.ingredientId,
    lot.categoryCode,
    lot.label,
    { spoiled: lot.derivedStatus === "REVIEW" },
  );
  const isReview = badge.tone === "review";

  return (
    <article className={styles.useSoonCard}>
      <div className={styles.useSoonCardTop}>
        <div
          className={
            isReview ? styles.useSoonIconBoxReview : styles.useSoonIconBoxWarm
          }
        >
          <img
            src={iconSrc}
            alt=""
            aria-hidden="true"
            width={34}
            height={34}
            loading="lazy"
            decoding="async"
            className={styles.useSoonIconImg}
          />
        </div>
        <p className={styles.useSoonCardName}>{lot.label}</p>
      </div>
      <div className={styles.useSoonBadgeRow}>
        <span
          className={
            isReview ? styles.useSoonBadgeReview : styles.useSoonBadgeWarm
          }
        >
          {badge.text}
        </span>
      </div>
    </article>
  );
}

function UseSoonHeaders({
  overflowCount,
  onViewAll,
}: {
  overflowCount: number;
  onViewAll: () => void;
}) {
  return (
    <div className={styles.useSoonDesktopHeader}>
      <div className={styles.useSoonDesktopTitleGroup}>
        <FridgeIcon className={styles.trayFridgeIcon} />
        <h2 className={styles.useSoonDesktopHeading}>
          Khay tủ bếp cần dùng sớm
        </h2>
      </div>
      <div className={styles.useSoonHeaderActions}>
        <span className={styles.useSoonDesktopCaption}>
          Ưu tiên chế biến để giữ trọn độ tươi ngon
        </span>
        <button
          type="button"
          className={
            overflowCount > 0
              ? styles.useSoonOverflowBtn
              : styles.useSoonOpenLink
          }
          onClick={onViewAll}
        >
          {overflowCount > 0
            ? `+${overflowCount} nguyên liệu khác`
            : "Mở Tủ lạnh →"}
        </button>
      </div>
    </div>
  );
}

export function TodayUseSoonTray({
  items,
  overflowCount,
  todayIso,
  error,
  onRetry,
  onViewAll,
}: TodayUseSoonTrayProps) {
  const visibleItems = items.slice(0, MAX_USE_SOON_ITEMS);
  if (visibleItems.length === 0 && !error) return null;

  return (
    <section className={styles.useSoonSection} aria-label="Cần dùng sớm">
      <div className={styles.useSoonMobileHeader}>
        <h2 className={styles.useSoonMobileHeading}>Cần dùng sớm</h2>
        <div className={styles.useSoonHeaderActions}>
          {overflowCount > 0 ? (
            <button
              type="button"
              className={styles.useSoonOverflowBtn}
              onClick={onViewAll}
            >
              {`+${overflowCount} nguyên liệu khác`}
            </button>
          ) : null}
          <button
            type="button"
            className={styles.useSoonOpenLink}
            onClick={onViewAll}
          >
            Mở Tủ lạnh →
          </button>
        </div>
      </div>

      <div className={styles.useSoonTray}>
        <UseSoonHeaders overflowCount={overflowCount} onViewAll={onViewAll} />
        {error ? (
          <InlineErrorAlert error={error} {...(onRetry ? { onRetry } : {})} />
        ) : null}
        {visibleItems.length > 0 ? (
          <div
            className={styles.useSoonTrack}
            tabIndex={0}
            role="group"
            aria-label="Các nguyên liệu cần dùng sớm"
          >
            {visibleItems.map((lot) => (
              <UseSoonItemCard key={lot.id} lot={lot} todayIso={todayIso} />
            ))}
          </div>
        ) : null}
        <p className={styles.useSoonDisclaimer}>{PANTRY_DISCLAIMER_TEXT}</p>
      </div>
    </section>
  );
}
