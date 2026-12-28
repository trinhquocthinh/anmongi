import type { DishDto } from "@trinhquocthinh/contracts";
import { DISH_ROLE_OPTIONS } from "../../../domain/onboardingLabels";
import { CollapsibleChipGroup } from "../CollapsibleChipGroup";
import styles from "../onboarding.module.css";

interface FavoriteDishesSectionProps {
  dishes: readonly DishDto[];
  favoriteDishIds: readonly string[];
  isDisabled: boolean;
  favoritesError: string | null;
  onToggleFavorite: (dishId: string) => void;
}

export function FavoriteDishesSection({
  dishes,
  favoriteDishIds,
  isDisabled,
  favoritesError,
  onToggleFavorite,
}: FavoriteDishesSectionProps) {
  return (
    <section className={styles.section}>
      <div className={styles.card}>
        <div className={styles.cardHeaderRow}>
          <h2 className={styles.sectionTitle}>Món ruột (chọn vài món)</h2>
          {favoriteDishIds.length > 0 ? (
            <span className={styles.selectedCount}>
              Đã chọn {favoriteDishIds.length}
            </span>
          ) : null}
        </div>
        {DISH_ROLE_OPTIONS.map((roleOpt) => {
          const options = dishes
            .filter((dish) => dish.role === roleOpt.value)
            .map((dish) => ({ id: dish.id, label: dish.name }));
          return (
            <CollapsibleChipGroup
              key={roleOpt.value}
              title={roleOpt.label}
              selectedIds={favoriteDishIds}
              options={options}
              defaultOpen={roleOpt.value === "MAIN"}
              isDisabled={isDisabled}
              onToggle={onToggleFavorite}
            />
          );
        })}
        {favoritesError ? (
          <p role="alert" className={styles.alertMessage}>
            {favoritesError}
          </p>
        ) : null}
      </div>
    </section>
  );
}
