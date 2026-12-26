import type { DishDto } from "@trinhquocthinh/contracts";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import {
  getCookMethodLabel,
  getDishSourceLabel,
  getPrepTagLabels,
} from "../../../domain/dishCardMeta";
import styles from "../dishCatalog.module.css";

interface DishCardProps {
  dish: DishDto;
  canToggleFavorite: boolean;
  isSavingAny: boolean;
  isThisDishSaving: boolean;
  onToggleFavorite: (dish: DishDto) => void;
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path
        d="M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9L12 3z"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DishCard({
  dish,
  canToggleFavorite,
  isSavingAny,
  isThisDishSaving,
  onToggleFavorite,
}: DishCardProps) {
  const cookLabel = getCookMethodLabel(dish.cookMethod);
  const prepLabels = getPrepTagLabels(dish.prepTags);
  const favoriteLabel = dish.isFavorite ? "Đã chọn món ruột" : "Món ruột";

  return (
    <article className={`${ui.card} ${styles.cardSpace}`}>
      <div className={styles.searchField}>
        <p className={styles.dishName}>{dish.name}</p>
        <div className={styles.metaRow}>
          <span className={ui.metaChip}>
            {getDishSourceLabel(dish.sourceType)}
          </span>
          {cookLabel ? <span className={ui.metaChip}>{cookLabel}</span> : null}
          {prepLabels.map((label) => (
            <span key={label} className={ui.metaChip}>
              {label}
            </span>
          ))}
        </div>
      </div>

      {canToggleFavorite ? (
        <button
          type="button"
          aria-pressed={dish.isFavorite}
          aria-label={`${favoriteLabel}: ${dish.name}`}
          aria-disabled={isSavingAny}
          aria-busy={isThisDishSaving}
          className={`${ui.chip} ${styles.favDisabled} ${dish.isFavorite ? ui.chipSelected : ""}`}
          onClick={() => {
            if (!isSavingAny) onToggleFavorite(dish);
          }}
        >
          <StarIcon filled={dish.isFavorite} />
          <span>{favoriteLabel}</span>
        </button>
      ) : dish.isFavorite ? (
        <span className={styles.favBadge}>
          <StarIcon filled />
          <span>Món ruột</span>
        </span>
      ) : null}
    </article>
  );
}
