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
  inMethodGroup?: boolean;
  inFavoriteGroup?: boolean;
  mainIngredientNames: readonly string[];
  canToggleFavorite: boolean;
  isSavingAny: boolean;
  isThisDishSaving: boolean;
  onToggleFavorite: (dish: DishDto) => void;
  onSelectDish: (dish: DishDto) => void;
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      width="20"
      height="20"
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

function FavoriteControl({
  dish,
  canToggleFavorite,
  isSavingAny,
  isThisDishSaving,
  onToggleFavorite,
}: {
  dish: DishDto;
  canToggleFavorite: boolean;
  isSavingAny: boolean;
  isThisDishSaving: boolean;
  onToggleFavorite: (dish: DishDto) => void;
}) {
  const favoriteLabel = dish.isFavorite ? "Đã chọn món ruột" : "Món ruột";
  if (canToggleFavorite) {
    return (
      <button
        type="button"
        aria-pressed={dish.isFavorite}
        aria-label={`${favoriteLabel}: ${dish.name}`}
        aria-disabled={isSavingAny}
        aria-busy={isThisDishSaving}
        className={`${styles.favButton} ${styles.favDisabled} ${dish.isFavorite ? styles.favButtonSelected : ""}`}
        onClick={(e) => {
          e.stopPropagation();
          if (!isSavingAny) onToggleFavorite(dish);
        }}
      >
        <StarIcon filled={dish.isFavorite} />
        <span className={styles.favButtonText}>{favoriteLabel}</span>
      </button>
    );
  }
  if (!dish.isFavorite) return null;
  return (
    <span className={styles.favBadge}>
      <StarIcon filled />
      <span>Món ruột</span>
    </span>
  );
}

function DishCardSubInfo({
  dish,
  inMethodGroup,
  cookLabel,
  mainIngredientNames,
}: {
  dish: DishDto;
  inMethodGroup: boolean;
  cookLabel: string | null;
  mainIngredientNames: readonly string[];
}) {
  return (
    <span className={styles.subInfoRow}>
      {mainIngredientNames.length > 0 ? (
        <span className={styles.ingredientLine}>
          {mainIngredientNames.join(" · ")}
        </span>
      ) : null}
      {!inMethodGroup && cookLabel ? (
        <span className={styles.mobileCookHint}>· {cookLabel}</span>
      ) : null}
      {dish.sourceType === "SEED" ? (
        <span className={styles.seedSourceChip}>
          {getDishSourceLabel(dish.sourceType)}
        </span>
      ) : null}
    </span>
  );
}

function DishCardBody({
  dish,
  inMethodGroup,
  mainIngredientNames,
  onSelectDish,
}: {
  dish: DishDto;
  inMethodGroup: boolean;
  mainIngredientNames: readonly string[];
  onSelectDish: (dish: DishDto) => void;
}) {
  const cookLabel = getCookMethodLabel(dish.cookMethod);
  const prepLabels = getPrepTagLabels(dish.prepTags);
  const roleLabel = dish.role === "MAIN" ? "Món mặn" : "Canh/Rau";

  return (
    <button
      type="button"
      className={styles.cardMainTrigger}
      onClick={() => onSelectDish(dish)}
    >
      <span className={styles.desktopRoleLine}>
        <span className={styles.roleCookText}>
          {cookLabel ? `${roleLabel} · ${cookLabel}` : roleLabel}
        </span>
      </span>

      <span className={styles.dishTitleRow}>
        <span
          className={`${styles.roleDot} ${dish.role === "MAIN" ? styles.roleDotMain : styles.roleDotSide}`}
          aria-hidden="true"
        />
        <span className={styles.dishName}>{dish.name}</span>
        {dish.sourceType === "CUSTOM" ? (
          <span className={styles.customSourceChip}>
            {getDishSourceLabel(dish.sourceType)}
          </span>
        ) : null}
      </span>

      <DishCardSubInfo
        dish={dish}
        inMethodGroup={inMethodGroup}
        cookLabel={cookLabel}
        mainIngredientNames={mainIngredientNames}
      />

      <span className={styles.metaRow}>
        {prepLabels.map((label) => (
          <span
            key={label}
            className={
              label === "Chưa gắn nhãn" ? ui.metaChip : styles.prepChip
            }
          >
            {label}
          </span>
        ))}
      </span>
    </button>
  );
}

export function DishCard({
  dish,
  inMethodGroup = false,
  inFavoriteGroup = false,
  mainIngredientNames,
  canToggleFavorite,
  isSavingAny,
  isThisDishSaving,
  onToggleFavorite,
  onSelectDish,
}: DishCardProps) {
  const accentClass =
    dish.role === "MAIN" ? styles.cardRoleMain : styles.cardRoleSide;
  const favGroupClass = inFavoriteGroup ? styles.cardInFavoriteGroup : "";

  return (
    <article className={`${styles.dishCard} ${accentClass} ${favGroupClass}`}>
      <div className={styles.cardTopRow}>
        <DishCardBody
          dish={dish}
          inMethodGroup={inMethodGroup}
          mainIngredientNames={mainIngredientNames}
          onSelectDish={onSelectDish}
        />
        <div className={styles.cardActionSlot}>
          <FavoriteControl
            dish={dish}
            canToggleFavorite={canToggleFavorite}
            isSavingAny={isSavingAny}
            isThisDishSaving={isThisDishSaving}
            onToggleFavorite={onToggleFavorite}
          />
        </div>
      </div>
    </article>
  );
}
