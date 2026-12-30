import { useId, type RefObject } from "react";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import {
  DISH_FILTER_OPTIONS,
  type DishCatalogFilter,
} from "../../../domain/dishFilter";
import {
  DISH_MARKET_GROUP_OPTIONS,
  type DishMarketGroup,
} from "../../../domain/dishMarketGroup";
import styles from "../dishCatalog.module.css";

interface DishCatalogFiltersProps {
  query: string;
  filter: DishCatalogFilter;
  marketGroup: DishMarketGroup | null;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onQueryChange: (value: string) => void;
  onFilterChange: (value: DishCatalogFilter) => void;
  onMarketGroupToggle: (value: DishMarketGroup) => void;
}

function SearchIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}

function RoleAndMarketChips({
  filter,
  marketGroup,
  onFilterChange,
  onMarketGroupToggle,
}: {
  filter: DishCatalogFilter;
  marketGroup: DishMarketGroup | null;
  onFilterChange: (value: DishCatalogFilter) => void;
  onMarketGroupToggle: (value: DishMarketGroup) => void;
}) {
  return (
    <>
      <div className={styles.chipBar} role="group" aria-label="Lọc sổ món">
        {DISH_FILTER_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={filter === option.value}
            className={`${ui.chip} ${styles.filterChip} ${filter === option.value ? ui.chipSelected : ""}`}
            onClick={() => onFilterChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div
        className={styles.marketBar}
        role="group"
        aria-label="Lọc theo nhóm nguyên liệu"
      >
        {DISH_MARKET_GROUP_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={marketGroup === option.value}
            className={`${ui.chip} ${styles.filterChip} ${marketGroup === option.value ? ui.chipSelected : ""}`}
            onClick={() => onMarketGroupToggle(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </>
  );
}

export function DishCatalogFilters({
  query,
  filter,
  marketGroup,
  searchInputRef,
  onQueryChange,
  onFilterChange,
  onMarketGroupToggle,
}: DishCatalogFiltersProps) {
  const searchId = useId();
  return (
    <div className={styles.filterStack}>
      <div className={styles.searchField}>
        <label htmlFor={searchId} className={styles.label}>
          Tìm tên món
        </label>
        <div className={styles.searchWrap}>
          <span className={styles.searchIcon}>
            <SearchIcon />
          </span>
          <input
            ref={searchInputRef}
            id={searchId}
            type="search"
            value={query}
            placeholder="Ví dụ: cá kho, đậu hũ, canh chua..."
            className={`${ui.textInput} ${styles.searchInput}`}
            onChange={(e) => onQueryChange(e.target.value)}
          />
        </div>
      </div>

      <RoleAndMarketChips
        filter={filter}
        marketGroup={marketGroup}
        onFilterChange={onFilterChange}
        onMarketGroupToggle={onMarketGroupToggle}
      />
    </div>
  );
}
