import type { DishDto } from "@trinhquocthinh/contracts";
import {
  CardListSkeleton,
  InlineErrorAlert,
} from "../../../../../shared/components/QueryFeedback";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import {
  buildCatalogDisplayItems,
  resolveIngredientNames,
} from "../../../domain/dishMarketGroup";
import styles from "../dishCatalog.module.css";
import { DishCard } from "../DishCard";

export interface DishCatalogListProps {
  dishes: readonly DishDto[];
  grouped: boolean;
  collapsedGroups: ReadonlySet<string>;
  ingredientNames: ReadonlyMap<string, string>;
  canToggleFavorite: boolean;
  isSavingAny: boolean;
  pendingDishId: string | null;
  onToggleGroup: (groupKey: string) => void;
  onToggleFavorite: (dish: DishDto) => void;
  onSelectDish: (dish: DishDto) => void;
  onResetFilters: () => void;
}

function DishCatalogEmpty({ onResetFilters }: { onResetFilters: () => void }) {
  return (
    <div className={`${ui.card} ${styles.emptyBox}`}>
      <p className={styles.emptyText}>Chưa tìm thấy món khớp từ khóa này.</p>
      <button
        type="button"
        className={ui.secondaryControl}
        onClick={onResetFilters}
      >
        Xóa lọc
      </button>
    </div>
  );
}

function GroupHeaderRow({
  groupKey,
  label,
  count,
  isFavorite,
  collapsed,
  onToggle,
}: {
  groupKey: string;
  label: string;
  count: number;
  isFavorite: boolean;
  collapsed: boolean;
  onToggle: (key: string) => void;
}) {
  return (
    <div
      className={`${styles.sectionHeader} ${isFavorite ? styles.sectionHeaderFavorite : ""}`}
    >
      <span className={styles.sectionHeaderLeft}>
        <span className={styles.sectionHeaderTitle}>
          {isFavorite ? `★ ${label}` : label}
        </span>
        <span className={styles.sectionHeaderCount}>{count} món</span>
      </span>
      <button
        type="button"
        aria-expanded={!collapsed}
        aria-label={`${collapsed ? "Mở rộng" : "Thu gọn"} nhóm ${label}`}
        className={styles.collapseButton}
        onClick={() => onToggle(groupKey)}
      >
        <span>{collapsed ? "Mở" : "Thu gọn"}</span>
        <span aria-hidden="true">{collapsed ? "▾" : "▴"}</span>
      </button>
    </div>
  );
}

export function DishCatalogBody({
  isLoading,
  hasDishes,
  loadError,
  onRetry,
  listProps,
}: {
  isLoading: boolean;
  hasDishes: boolean;
  loadError: unknown;
  onRetry: () => void;
  listProps: DishCatalogListProps;
}) {
  return (
    <>
      {loadError ? (
        <InlineErrorAlert error={loadError} onRetry={onRetry} />
      ) : null}
      {isLoading ? (
        <CardListSkeleton count={4} label="Đang tải Sổ món" />
      ) : hasDishes ? (
        <DishCatalogList {...listProps} />
      ) : null}
    </>
  );
}

function DishCatalogList({
  dishes,
  grouped,
  collapsedGroups,
  ingredientNames,
  canToggleFavorite,
  isSavingAny,
  pendingDishId,
  onToggleGroup,
  onToggleFavorite,
  onSelectDish,
  onResetFilters,
}: DishCatalogListProps) {
  if (dishes.length === 0) {
    return <DishCatalogEmpty onResetFilters={onResetFilters} />;
  }
  return (
    <div className={styles.grid}>
      {buildCatalogDisplayItems(dishes, grouped, collapsedGroups).map((item) =>
        item.kind === "header" ? (
          <GroupHeaderRow
            key={item.key}
            groupKey={item.key}
            label={item.label}
            count={item.count}
            isFavorite={item.tone === "favorite"}
            collapsed={collapsedGroups.has(item.key)}
            onToggle={onToggleGroup}
          />
        ) : (
          <DishCard
            key={item.dish.id}
            dish={item.dish}
            inMethodGroup={item.inMethodGroup}
            inFavoriteGroup={item.inFavoriteGroup}
            mainIngredientNames={resolveIngredientNames(
              item.dish.mainIngredientIds,
              ingredientNames,
            )}
            canToggleFavorite={canToggleFavorite}
            isSavingAny={isSavingAny}
            isThisDishSaving={pendingDishId === item.dish.id}
            onToggleFavorite={onToggleFavorite}
            onSelectDish={onSelectDish}
          />
        ),
      )}
    </div>
  );
}
