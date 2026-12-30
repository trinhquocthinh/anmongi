import type { SuggestionItemDto } from "@trinhquocthinh/contracts";
import { useState } from "react";
import {
  getDishImageSrc,
  getTopReasons,
  groupPrepMismatches,
} from "../../../../planned-dishes/domain/suggestionMeta";
import type { TodaySuggestionFilter } from "../../../application/useKitchenToday";
import styles from "../kitchenToday.module.css";

const FILTER_OPTIONS: ReadonlyArray<{
  value: TodaySuggestionFilter;
  label: string;
}> = [
  { value: "ALL", label: "Tất cả" },
  { value: "MAIN", label: "Món mặn đậm đà" },
  { value: "SIDE_SOUP_VEG", label: "Canh thanh mát" },
];

export interface TodaySuggestionsSectionProps {
  items: readonly SuggestionItemDto[];
  hasAnySuggestions: boolean;
  filter: TodaySuggestionFilter;
  onChangeFilter: (next: TodaySuggestionFilter) => void;
  queuedDishIds: ReadonlySet<string>;
  isQueueFull: boolean;
  isReadOnly: boolean;
  addingDishId: string | null;
  onAddSuggestion: (dishId: string, dishName: string) => void;
}

function SuggestionPhoto({ dish }: { dish: SuggestionItemDto["dish"] }) {
  const [failed, setFailed] = useState(false);
  const src = getDishImageSrc(dish.id);
  if (!src || failed) {
    return (
      <div className={styles.suggestionPhotoFallback} aria-hidden="true">
        <img
          src="/nav-icons/cookbook.webp"
          alt=""
          width={56}
          height={56}
          className={styles.heroFallbackIcon}
        />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={dish.name}
      loading="lazy"
      decoding="async"
      className={styles.suggestionPhotoImg}
      onError={() => setFailed(true)}
    />
  );
}

function SuggestionPills({ item }: { item: SuggestionItemDto }) {
  const topReasons = getTopReasons(item.reasons).slice(0, 1);
  const mismatches = groupPrepMismatches(item.prepMismatches);
  const fitLabel =
    mismatches.length === 0
      ? "Hợp cả nhà"
      : `${mismatches[0]!.missingLabels[0] ?? "Chỉnh chút"} cho ${mismatches[0]!.displayName}`;
  return (
    <div className={styles.suggestionPills}>
      {topReasons.map((reason) => (
        <span key={reason.code} className={styles.suggestionPillReason}>
          {reason.text}
        </span>
      ))}
      <span
        className={
          mismatches.length === 0
            ? styles.suggestionPillFit
            : styles.suggestionPillNote
        }
      >
        {fitLabel}
      </span>
    </div>
  );
}

function SuggestionEditorialCard({
  item,
  isQueued,
  isQueueFull,
  isReadOnly,
  isAdding,
  onAdd,
}: {
  item: SuggestionItemDto;
  isQueued: boolean;
  isQueueFull: boolean;
  isReadOnly: boolean;
  isAdding: boolean;
  onAdd: () => void;
}) {
  const btnText = isQueued
    ? "✓ Đã thêm vào mâm"
    : isAdding
      ? "Đang thêm..."
      : "+ Cho vào mâm";

  return (
    <article className={styles.suggestionCard}>
      <div className={styles.suggestionCardTop}>
        <div className={styles.suggestionMedia}>
          <SuggestionPhoto dish={item.dish} />
        </div>
        <div className={styles.suggestionBody}>
          <h3 className={styles.suggestionDishTitle}>{item.dish.name}</h3>
          <SuggestionPills item={item} />
        </div>
      </div>
      {!isReadOnly ? (
        <div className={styles.suggestionFooter}>
          <button
            type="button"
            className={
              isQueued
                ? `${styles.suggestionAddBtn} ${styles.suggestionAddBtnAdded}`
                : styles.suggestionAddBtn
            }
            disabled={isQueued || isQueueFull || isAdding}
            onClick={onAdd}
          >
            {btnText}
          </button>
        </div>
      ) : null}
    </article>
  );
}

function SuggestionsHeader({
  filter,
  onChangeFilter,
}: {
  filter: TodaySuggestionFilter;
  onChangeFilter: (next: TodaySuggestionFilter) => void;
}) {
  return (
    <div className={styles.suggestionsHeader}>
      <h2 className={styles.suggestionsHeading}>Hôm nay đổi gió món gì?</h2>
      <div
        className={styles.filterPills}
        role="group"
        aria-label="Lọc món gợi ý"
      >
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            aria-pressed={filter === opt.value}
            className={
              filter === opt.value ? styles.filterPillActive : styles.filterPill
            }
            onClick={() => onChangeFilter(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function TodaySuggestionsSection({
  items,
  hasAnySuggestions,
  filter,
  onChangeFilter,
  queuedDishIds,
  isQueueFull,
  isReadOnly,
  addingDishId,
  onAddSuggestion,
}: TodaySuggestionsSectionProps) {
  if (!hasAnySuggestions) return null;

  return (
    <section
      className={styles.suggestionsSection}
      aria-label="Hôm nay đổi gió món gì?"
    >
      <SuggestionsHeader filter={filter} onChangeFilter={onChangeFilter} />
      {items.length > 0 ? (
        <div className={styles.suggestionsGrid}>
          {items.map((item) => (
            <SuggestionEditorialCard
              key={item.dish.id}
              item={item}
              isQueued={queuedDishIds.has(item.dish.id)}
              isQueueFull={isQueueFull}
              isReadOnly={isReadOnly}
              isAdding={addingDishId === item.dish.id}
              onAdd={() => onAddSuggestion(item.dish.id, item.dish.name)}
            />
          ))}
        </div>
      ) : (
        <p className={styles.suggestionsEmpty}>
          Chưa có món gợi ý phù hợp với bộ lọc này.
        </p>
      )}
    </section>
  );
}
