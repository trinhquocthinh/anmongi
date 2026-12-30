import { useState } from "react";
import { getDishImageSrc } from "../../../../planned-dishes/domain/suggestionMeta";
import type { HeroIngredientPill } from "../../../domain/kitchenTodayMeta";
import styles from "../kitchenToday.module.css";
import { SnowflakeIcon } from "../TodayIcons";

export function HeroPhoto({
  dishId,
  dishName,
}: {
  dishId: string | undefined;
  dishName: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = dishId ? getDishImageSrc(dishId) : null;
  if (!src || failed) {
    return (
      <div className={styles.heroPhotoFallback} aria-hidden="true">
        <img
          src="/nav-icons/planned.webp"
          alt=""
          width={72}
          height={72}
          className={styles.heroFallbackIcon}
        />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={dishName}
      decoding="async"
      className={styles.heroPhotoImg}
      onError={() => setFailed(true)}
    />
  );
}

export function HeroReadinessBar({
  pills,
  readyCount,
  totalCount,
}: {
  pills: readonly HeroIngredientPill[];
  readyCount: number;
  totalCount: number;
}) {
  if (pills.length === 0) return null;
  const pct = totalCount > 0 ? Math.round((readyCount / totalCount) * 100) : 0;
  return (
    <>
      <div className={styles.heroPills}>
        {pills.map((pill) => (
          <span
            key={pill.label}
            className={
              pill.ready ? styles.heroPillReady : styles.heroPillPending
            }
          >
            {pill.ready ? `${pill.label} ✓` : pill.label}
          </span>
        ))}
      </div>
      {readyCount > 0 ? (
        <div className={styles.heroProgressRow}>
          <div className={styles.heroProgressTrack} aria-hidden="true">
            <div
              className={styles.heroProgressFill}
              style={{ width: `${Math.max(pct, 12)}%` }}
            />
          </div>
          <span className={styles.heroProgressLabel}>
            {`${readyCount}/${totalCount} sẵn`}
          </span>
        </div>
      ) : null}
    </>
  );
}

export function HeroTopRow({ hasReminder }: { hasReminder: boolean }) {
  return (
    <div className={styles.heroMobileTopRow}>
      <div className={styles.heroStatusLeft}>
        <span className={styles.heroStatusDot} aria-hidden="true" />
        <span className={styles.heroStatusText}>
          {hasReminder ? "MÓN KẾ TIẾP #1 · NHẮC RÃ ĐÔNG" : "MÓN KẾ TIẾP #1"}
        </span>
      </div>
      {hasReminder ? (
        <span className={styles.heroFreezerPill}>
          <SnowflakeIcon />
          <span>Ngăn đông</span>
        </span>
      ) : null}
    </div>
  );
}
