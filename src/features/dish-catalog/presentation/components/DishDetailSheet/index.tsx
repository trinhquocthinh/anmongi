import type { DishDto } from "@trinhquocthinh/contracts";
import { BottomSheet } from "../../../../../shared/components/BottomSheet";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import {
  getCookMethodLabel,
  getDishSourceLabel,
  getPrepTagLabels,
} from "../../../domain/dishCardMeta";
import {
  resolveIngredientEntries,
  resolveIngredientNames,
  type IngredientEntry,
} from "../../../domain/dishMarketGroup";
import styles from "./DishDetailSheet.module.css";

interface DishDetailSheetProps {
  dish: DishDto | null;
  ingredientNames: ReadonlyMap<string, string>;
  openPantryIngredientIds: ReadonlySet<string>;
  canToggleFavorite: boolean;
  isSavingAny: boolean;
  onToggleFavorite: (dish: DishDto) => void;
  onClose: () => void;
}

function IngredientChecklistCard({
  mainEntries,
  subNames,
  openPantryIngredientIds,
}: {
  mainEntries: readonly IngredientEntry[];
  subNames: readonly string[];
  openPantryIngredientIds: ReadonlySet<string>;
}) {
  if (mainEntries.length === 0 && subNames.length === 0) return null;
  return (
    <div className={styles.sectionGroup}>
      <p className={styles.sectionHeading}>Nguyên liệu cần có</p>
      <div className={styles.ingredientCard}>
        {mainEntries.map((entry) => {
          const inPantry = openPantryIngredientIds.has(entry.id);
          return (
            <div key={entry.id} className={styles.ingredientRow}>
              <span className={styles.ingredientLeft}>
                <span className={styles.ingredientIcon} aria-hidden="true">
                  {entry.icon}
                </span>
                <span className={styles.ingredientName}>{entry.name}</span>
              </span>
              <span
                className={inPantry ? styles.statusInPantry : styles.statusMain}
              >
                {inPantry ? "Đang có ở tủ" : "Nguyên liệu chính"}
              </span>
            </div>
          );
        })}
        {subNames.length > 0 ? (
          <div className={styles.subFooter}>
            Phụ liệu: {subNames.join(", ")}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function DishDetailBadges({ dish }: { dish: DishDto }) {
  const cookLabel = getCookMethodLabel(dish.cookMethod);
  const prepLabels = getPrepTagLabels(dish.prepTags);
  const roleLabel = dish.role === "MAIN" ? "Món mặn" : "Canh/Rau";
  return (
    <div className={styles.badgeRow}>
      <span className={styles.roleBadge}>
        {cookLabel ? `${roleLabel} · ${cookLabel}` : roleLabel}
      </span>
      {prepLabels.map((label) => (
        <span
          key={label}
          className={label === "Chưa gắn nhãn" ? ui.metaChip : styles.prepChip}
        >
          {label}
        </span>
      ))}
    </div>
  );
}

export function DishDetailSheet({
  dish,
  ingredientNames,
  openPantryIngredientIds,
  canToggleFavorite,
  isSavingAny,
  onToggleFavorite,
  onClose,
}: DishDetailSheetProps) {
  if (!dish) return null;

  const mainEntries = resolveIngredientEntries(
    dish.mainIngredientIds,
    ingredientNames,
  );
  const subNames = resolveIngredientNames(
    dish.subIngredientIds,
    ingredientNames,
  );

  return (
    <BottomSheet
      open
      title={dish.name}
      headerBadge={getDishSourceLabel(dish.sourceType)}
      onClose={onClose}
    >
      <div className={styles.content}>
        <DishDetailBadges dish={dish} />

        <IngredientChecklistCard
          mainEntries={mainEntries}
          subNames={subNames}
          openPantryIngredientIds={openPantryIngredientIds}
        />

        {dish.prepAdjustments.length > 0 ? (
          <ul className={styles.tipList}>
            {dish.prepAdjustments.map((adj) => (
              <li key={`${adj.tag}-${adj.tip}`}>{adj.tip}</li>
            ))}
          </ul>
        ) : null}

        {canToggleFavorite ? (
          <div className={styles.actions}>
            <button
              type="button"
              disabled={isSavingAny}
              className={`${ui.secondaryControl} ${styles.fullButton}`}
              onClick={() => onToggleFavorite(dish)}
            >
              {dish.isFavorite
                ? "Bỏ khỏi Món ruột của nhà"
                : "Đánh dấu là Món ruột"}
            </button>
          </div>
        ) : null}
      </div>
    </BottomSheet>
  );
}
