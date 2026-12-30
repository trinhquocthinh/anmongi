import type { DishDto } from "@trinhquocthinh/contracts";
import { useMemo, useRef, useState, type RefObject } from "react";
import type { HttpRequestFn } from "../../../../../shared/api/httpClient";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import {
  useDishCatalog,
  useOpenPantryIngredients,
} from "../../../application/useDishCatalog";
import { useToggleFavoriteDish } from "../../../application/useToggleFavoriteDish";
import {
  filterDishes,
  type DishCatalogFilter,
} from "../../../domain/dishFilter";
import {
  buildIngredientNameMap,
  type DishMarketGroup,
} from "../../../domain/dishMarketGroup";
import { createDishCatalogApi } from "../../../infrastructure/dishCatalogApi";
import styles from "../../components/dishCatalog.module.css";
import { DishCatalogFilters } from "../../components/DishCatalogFilters";
import { DishCatalogBody } from "../../components/DishCatalogList";
import { DishDetailSheet } from "../../components/DishDetailSheet";

export interface DishCatalogPageProps {
  request: HttpRequestFn;
  isReadOnly: boolean;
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

function useDishCatalogViewState(
  dishes: readonly DishDto[] | null,
  ingredients: readonly { readonly id: string; readonly name: string }[],
) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<DishCatalogFilter>("ALL");
  const [marketGroup, setMarketGroup] = useState<DishMarketGroup | null>(null);
  const [selectedDishId, setSelectedDishId] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  const ingredientNames = useMemo(
    () => buildIngredientNameMap(ingredients),
    [ingredients],
  );
  const visibleDishes = useMemo(
    () =>
      dishes
        ? filterDishes(dishes, query, filter, marketGroup, ingredientNames)
        : [],
    [dishes, filter, ingredientNames, marketGroup, query],
  );
  const selectedDish = useMemo(
    () => dishes?.find((d) => d.id === selectedDishId) ?? null,
    [dishes, selectedDishId],
  );
  const favCount = dishes?.filter((d) => d.isFavorite).length ?? 0;
  const shouldGroup =
    filter === "ALL" && query.trim().length === 0 && marketGroup === null;

  const toggleGroup = (key: string) =>
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return {
    query,
    setQuery,
    filter,
    setFilter,
    marketGroup,
    collapsedGroups,
    toggleGroup,
    ingredientNames,
    favCount,
    toggleMarketGroup: (g: DishMarketGroup) =>
      setMarketGroup((prev) => (prev === g ? null : g)),
    visibleDishes,
    selectedDish,
    setSelectedDishId,
    shouldGroup,
    resetFilters: () => {
      setQuery("");
      setFilter("ALL");
      setMarketGroup(null);
    },
  };
}

function CatalogTopControls({
  total,
  view,
  searchInputRef,
}: {
  total: number | null;
  view: ReturnType<typeof useDishCatalogViewState>;
  searchInputRef: RefObject<HTMLInputElement | null>;
}) {
  return (
    <>
      {total !== null ? (
        <p className={styles.summaryText}>
          {total} món · {view.favCount} món ruột của nhà
        </p>
      ) : null}
      <DishCatalogFilters
        query={view.query}
        filter={view.filter}
        marketGroup={view.marketGroup}
        searchInputRef={searchInputRef}
        onQueryChange={view.setQuery}
        onFilterChange={view.setFilter}
        onMarketGroupToggle={view.toggleMarketGroup}
      />
    </>
  );
}

export function DishCatalogPage({ request, isReadOnly }: DishCatalogPageProps) {
  const api = useMemo(() => createDishCatalogApi(request), [request]);
  const catalog = useDishCatalog(api);
  const favorite = useToggleFavoriteDish(api);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const view = useDishCatalogViewState(catalog.dishes, catalog.ingredients);
  const openPantryIds = useOpenPantryIngredients(
    api,
    Boolean(view.selectedDish),
  );
  const canToggleFavorite = !isReadOnly && catalog.profile !== null;
  const toggleFav = (dish: DishDto) =>
    void favorite.toggleFavorite(dish, catalog.profile?.householdId ?? null);

  return (
    <div className={styles.page}>
      <CatalogTopControls
        total={catalog.dishes?.length ?? null}
        view={view}
        searchInputRef={searchInputRef}
      />
      <DishCatalogBody
        isLoading={catalog.isLoading}
        hasDishes={catalog.dishes !== null}
        loadError={catalog.loadError}
        onRetry={catalog.retryLoad}
        listProps={{
          dishes: view.visibleDishes,
          grouped: view.shouldGroup,
          collapsedGroups: view.collapsedGroups,
          ingredientNames: view.ingredientNames,
          canToggleFavorite,
          isSavingAny: favorite.isSaving,
          pendingDishId: favorite.pendingDishId,
          onToggleGroup: view.toggleGroup,
          onToggleFavorite: toggleFav,
          onSelectDish: (dish) => view.setSelectedDishId(dish.id),
          onResetFilters: () => {
            view.resetFilters();
            searchInputRef.current?.focus();
          },
        }}
      />
      <DishCatalogOverlays
        dish={view.selectedDish}
        ingredientNames={view.ingredientNames}
        openPantryIds={openPantryIds}
        canToggleFavorite={canToggleFavorite}
        favorite={favorite}
        onToggleFavorite={toggleFav}
        onClose={() => view.setSelectedDishId(null)}
      />
    </div>
  );
}

function DishCatalogOverlays(props: {
  dish: DishDto | null;
  ingredientNames: ReadonlyMap<string, string>;
  openPantryIds: ReadonlySet<string>;
  canToggleFavorite: boolean;
  favorite: {
    isSaving: boolean;
    status: string | null;
    actionError: string | null;
  };
  onToggleFavorite: (dish: DishDto) => void;
  onClose: () => void;
}) {
  return (
    <>
      <DishDetailSheet
        dish={props.dish}
        ingredientNames={props.ingredientNames}
        openPantryIngredientIds={props.openPantryIds}
        canToggleFavorite={props.canToggleFavorite}
        isSavingAny={props.favorite.isSaving}
        onToggleFavorite={props.onToggleFavorite}
        onClose={props.onClose}
      />
      <FavoriteFeedback
        status={props.favorite.status}
        actionError={props.favorite.actionError}
      />
    </>
  );
}
