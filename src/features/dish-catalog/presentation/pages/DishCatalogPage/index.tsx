import type { DishDto } from "@trinhquocthinh/contracts";
import { useId, useMemo, useRef, useState, type RefObject } from "react";
import type { HttpRequestFn } from "../../../../../shared/api/httpClient";
import {
  CardListSkeleton,
  InlineErrorAlert,
} from "../../../../../shared/components/QueryFeedback";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { useDishCatalog } from "../../../application/useDishCatalog";
import { useToggleFavoriteDish } from "../../../application/useToggleFavoriteDish";
import {
  DISH_FILTER_OPTIONS,
  filterDishes,
  type DishCatalogFilter,
} from "../../../domain/dishFilter";
import { createDishCatalogApi } from "../../../infrastructure/dishCatalogApi";
import styles from "../../components/dishCatalog.module.css";
import { DishCard } from "../../components/DishCard";

export interface DishCatalogPageProps {
  request: HttpRequestFn;
  isReadOnly: boolean;
}

function DishSearchAndFilters({
  query,
  filter,
  searchInputRef,
  onQueryChange,
  onFilterChange,
}: {
  query: string;
  filter: DishCatalogFilter;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onQueryChange: (value: string) => void;
  onFilterChange: (value: DishCatalogFilter) => void;
}) {
  const searchId = useId();
  return (
    <>
      <div className={styles.searchField}>
        <label htmlFor={searchId} className={styles.label}>
          Tìm tên món
        </label>
        <input
          ref={searchInputRef}
          id={searchId}
          type="search"
          value={query}
          className={ui.textInput}
          onChange={(e) => onQueryChange(e.target.value)}
        />
      </div>
      <div className={styles.chipBar} role="group" aria-label="Lọc sổ món">
        {DISH_FILTER_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={filter === option.value}
            className={`${ui.chip} ${filter === option.value ? ui.chipSelected : ""}`}
            onClick={() => onFilterChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </>
  );
}

function DishCatalogList({
  dishes,
  canToggleFavorite,
  isSavingAny,
  pendingDishId,
  onToggleFavorite,
  onResetFilters,
}: {
  dishes: readonly DishDto[];
  canToggleFavorite: boolean;
  isSavingAny: boolean;
  pendingDishId: string | null;
  onToggleFavorite: (dish: DishDto) => void;
  onResetFilters: () => void;
}) {
  if (dishes.length === 0) {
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
  return (
    <div className={styles.grid}>
      {dishes.map((dish) => (
        <DishCard
          key={dish.id}
          dish={dish}
          canToggleFavorite={canToggleFavorite}
          isSavingAny={isSavingAny}
          isThisDishSaving={pendingDishId === dish.id}
          onToggleFavorite={onToggleFavorite}
        />
      ))}
    </div>
  );
}

function FavoriteFeedback({
  status,
  actionError,
}: {
  status: string | null;
  actionError: string | null;
}) {
  if (!status && !actionError) return null;
  return (
    <div className={styles.stickyFeedback}>
      {status ? (
        <p role="status" className={ui.statusToast}>
          {status}
        </p>
      ) : null}
      {actionError ? (
        <p role="alert" className={ui.actionAlert}>
          {actionError}
        </p>
      ) : null}
    </div>
  );
}

export function DishCatalogPage({ request, isReadOnly }: DishCatalogPageProps) {
  const api = useMemo(() => createDishCatalogApi(request), [request]);
  const catalog = useDishCatalog(api);
  const favorite = useToggleFavoriteDish(api);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<DishCatalogFilter>("ALL");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const visibleDishes = useMemo(
    () => (catalog.dishes ? filterDishes(catalog.dishes, query, filter) : []),
    [catalog.dishes, filter, query],
  );
  const loadedHouseholdId = catalog.profile?.householdId ?? null;
  const canToggleFavorite = !isReadOnly && catalog.profile !== null;

  const handleResetFilters = () => {
    setQuery("");
    setFilter("ALL");
    searchInputRef.current?.focus();
  };

  return (
    <div className={styles.page}>
      <DishSearchAndFilters
        query={query}
        filter={filter}
        searchInputRef={searchInputRef}
        onQueryChange={setQuery}
        onFilterChange={setFilter}
      />
      {catalog.loadError ? (
        <InlineErrorAlert
          error={catalog.loadError}
          onRetry={catalog.retryLoad}
        />
      ) : null}
      {catalog.isLoading ? (
        <CardListSkeleton count={4} label="Đang tải Sổ món" />
      ) : catalog.dishes !== null ? (
        <DishCatalogList
          dishes={visibleDishes}
          canToggleFavorite={canToggleFavorite}
          isSavingAny={favorite.isSaving}
          pendingDishId={favorite.pendingDishId}
          onToggleFavorite={(dish) =>
            void favorite.toggleFavorite(dish, loadedHouseholdId)
          }
          onResetFilters={handleResetFilters}
        />
      ) : null}
      <FavoriteFeedback
        status={favorite.status}
        actionError={favorite.actionError}
      />
    </div>
  );
}
