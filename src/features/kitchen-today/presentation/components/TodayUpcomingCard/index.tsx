import type { PlannedDishDto } from "@trinhquocthinh/contracts";
import { useState } from "react";
import { Link } from "react-router";
import {
  getDishImageSrc,
  getDishRoleLabel,
} from "../../../../planned-dishes/domain/suggestionMeta";
import styles from "../kitchenToday.module.css";

const MAX_PLANNED_DISHES = 7;

export interface TodayUpcomingCardProps {
  items: readonly PlannedDishDto[];
  isReadOnly: boolean;
  isMutating: boolean;
  onReorder: (index: number, direction: "up" | "down") => void;
}

function UpcomingThumb({ dish }: { dish: PlannedDishDto }) {
  const [failed, setFailed] = useState(false);
  const src = getDishImageSrc(dish.dishId);
  if (!src || failed) {
    return (
      <span className={styles.upcomingThumbFallback} aria-hidden="true">
        <img
          src="/nav-icons/planned.webp"
          alt=""
          width={28}
          height={28}
          className={styles.upcomingThumbFallbackImg}
        />
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={dish.dishSnapshot.name}
      loading="lazy"
      decoding="async"
      className={styles.upcomingThumb}
      onError={() => setFailed(true)}
    />
  );
}

function UpcomingRowControls({
  dishName,
  index,
  totalCount,
  isMutating,
  onReorder,
}: {
  dishName: string;
  index: number;
  totalCount: number;
  isMutating: boolean;
  onReorder: (index: number, direction: "up" | "down") => void;
}) {
  return (
    <div className={styles.upcomingControls}>
      <div className={styles.upcomingMoveGroup}>
        <button
          type="button"
          className={styles.upcomingMoveBtn}
          aria-label={`Đưa ${dishName} lên`}
          disabled={index === 0 || isMutating}
          onClick={() => onReorder(index, "up")}
        >
          ↑
        </button>
        <button
          type="button"
          className={styles.upcomingMoveBtn}
          aria-label={`Đưa ${dishName} xuống`}
          disabled={index >= totalCount - 1 || isMutating}
          onClick={() => onReorder(index, "down")}
        >
          ↓
        </button>
      </div>
      <Link to="/planned-dishes" className={styles.upcomingSwapLink}>
        Đổi món
      </Link>
    </div>
  );
}

function UpcomingRow({
  dish,
  index,
  totalCount,
  isReadOnly,
  isMutating,
  onReorder,
}: {
  dish: PlannedDishDto;
  index: number;
  totalCount: number;
  isReadOnly: boolean;
  isMutating: boolean;
  onReorder: (index: number, direction: "up" | "down") => void;
}) {
  const roleLabel = getDishRoleLabel(dish.dishSnapshot.role);

  return (
    <li
      className={
        index === 0 && totalCount > 1
          ? `${styles.upcomingTile} ${styles.upcomingTileFirst}`
          : styles.upcomingTile
      }
    >
      <UpcomingThumb dish={dish} />
      <div className={styles.upcomingBody}>
        <p className={styles.upcomingName}>
          {`${index + 1}. ${dish.dishSnapshot.name}`}
        </p>
        <span
          className={
            dish.dishSnapshot.role === "MAIN"
              ? styles.upcomingPillWarm
              : styles.upcomingPillCool
          }
        >
          {`${roleLabel} · ${dish.servings} phần`}
        </span>
      </div>
      {!isReadOnly ? (
        <UpcomingRowControls
          dishName={dish.dishSnapshot.name}
          index={index}
          totalCount={totalCount}
          isMutating={isMutating}
          onReorder={onReorder}
        />
      ) : null}
    </li>
  );
}

export function TodayUpcomingCard({
  items,
  isReadOnly,
  isMutating,
  onReorder,
}: TodayUpcomingCardProps) {
  if (items.length === 0) return null;

  return (
    <section className={styles.upcomingCard} aria-label="Thực đơn sắp nấu">
      <div className={styles.upcomingHeader}>
        <h2 className={styles.upcomingHeading}>
          <span className={styles.upcomingHeadingMobile}>Món sắp nấu</span>
          <span className={styles.upcomingHeadingDesktop}>
            Thực đơn sắp nấu
          </span>
        </h2>
        <span className={styles.upcomingCounter}>
          {`${items.length} / ${MAX_PLANNED_DISHES} món`}
        </span>
      </div>

      <ul className={styles.upcomingList}>
        {items.map((dish, index) => (
          <UpcomingRow
            key={dish.id}
            dish={dish}
            index={index}
            totalCount={items.length}
            isReadOnly={isReadOnly}
            isMutating={isMutating}
            onReorder={onReorder}
          />
        ))}
      </ul>
    </section>
  );
}
