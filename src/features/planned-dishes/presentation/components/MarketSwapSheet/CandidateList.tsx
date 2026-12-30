import type {
  MarketIngredientGroup,
  SuggestionItemDto,
} from "@trinhquocthinh/contracts";
import { useState } from "react";
import { CardListSkeleton } from "../../../../../shared/components/QueryFeedback";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import {
  findCookMethodLabel,
  getDishImageSrc,
  getDishRoleLabel,
} from "../../../domain/suggestionMeta";
import sharedStyles from "../plannedDishes.module.css";
import { PrepFitBadge, SuggestionDetails } from "../SuggestionDetails";
import styles from "./MarketSwapSheet.module.css";

function CandidateThumb({ dish }: { dish: SuggestionItemDto["dish"] }) {
  const [failed, setFailed] = useState(false);
  const dishImageUrl =
    "imageUrl" in dish && typeof dish.imageUrl === "string"
      ? dish.imageUrl
      : null;
  const imageSrc = dishImageUrl ?? getDishImageSrc(dish.id);
  if (!imageSrc || failed) return null;
  return (
    <div className={styles.candidateThumb} aria-hidden="true">
      <img
        src={imageSrc}
        alt=""
        loading="lazy"
        decoding="async"
        className={styles.candidateThumbImg}
        onError={() => setFailed(true)}
      />
    </div>
  );
}

function SelectionCheck({ selected }: { selected: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`${styles.selectDot} ${selected ? styles.selectDotSelected : ""}`}
    >
      {selected ? (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 13l4 4L19 7" />
        </svg>
      ) : null}
    </span>
  );
}

function CandidateCard({
  item,
  selected,
  isSwapping,
  onSelectDish,
}: {
  item: SuggestionItemDto;
  selected: boolean;
  isSwapping: boolean;
  onSelectDish: (item: SuggestionItemDto) => void;
}) {
  const roleLabel = getDishRoleLabel(item.dish.role);
  const cookLabel = findCookMethodLabel(item.dish.cookMethod);
  const categoryText = cookLabel ? `${roleLabel} · ${cookLabel}` : roleLabel;

  return (
    <li
      className={`${styles.candidateCard} ${selected ? styles.candidateSelected : ""}`}
    >
      <CandidateThumb dish={item.dish} />
      <div className={styles.candidateBody}>
        <div className={styles.candidateHeader}>
          <button
            type="button"
            aria-pressed={selected}
            aria-disabled={isSwapping}
            className={styles.candidateTrigger}
            onClick={() => {
              if (!isSwapping) onSelectDish(item);
            }}
          >
            {item.dish.name}
          </button>
          <SelectionCheck selected={selected} />
        </div>
        <div className={styles.candidateBadges}>
          <span className={sharedStyles.roleCookPill}>{categoryText}</span>
          <PrepFitBadge item={item} />
        </div>
        <SuggestionDetails item={item} showDaysSinceCooked hideInlineFitBadge />
      </div>
    </li>
  );
}

function CandidateEmptyState({
  marketGroup,
  hiddenDislikedCount,
  includeDisliked,
  isSwapping,
  onClearFilter,
  onShowDisliked,
}: {
  marketGroup: MarketIngredientGroup | null;
  hiddenDislikedCount: number;
  includeDisliked: boolean;
  isSwapping: boolean;
  onClearFilter: () => void;
  onShowDisliked: () => void;
}) {
  const showDislikedPrompt = !includeDisliked && hiddenDislikedCount > 0;
  return (
    <div className={styles.emptyCard}>
      <p className={sharedStyles.emptyText}>
        {showDislikedPrompt
          ? `Có ${hiddenDislikedCount} món bị ẩn vì có người không ăn.`
          : "Chưa có món thay thế phù hợp bộ lọc này."}
      </p>
      <div className={styles.emptyActions}>
        {showDislikedPrompt ? (
          <button
            type="button"
            className={`${ui.secondaryControl} ${sharedStyles.controlLocked}`}
            aria-disabled={isSwapping}
            onClick={() => {
              if (!isSwapping) onShowDisliked();
            }}
          >
            Hiện món có người không ăn
          </button>
        ) : null}
        {marketGroup !== null ? (
          <button
            type="button"
            className={`${ui.secondaryControl} ${sharedStyles.controlLocked}`}
            aria-disabled={isSwapping}
            onClick={() => {
              if (!isSwapping) onClearFilter();
            }}
          >
            Bỏ lọc
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function CandidateListBody(props: {
  items: readonly SuggestionItemDto[] | null;
  isLoading: boolean;
  marketGroup: MarketIngredientGroup | null;
  hiddenDislikedCount: number;
  includeDisliked: boolean;
  selectedDishId: string | null;
  isSwapping: boolean;
  onSelectDish: (item: SuggestionItemDto) => void;
  onClearFilter: () => void;
  onShowDisliked: () => void;
}) {
  if (props.isLoading) {
    return <CardListSkeleton count={3} label="Đang tải món thay thế" />;
  }
  if (props.items === null) return null;
  if (props.items.length === 0) {
    return (
      <CandidateEmptyState
        marketGroup={props.marketGroup}
        hiddenDislikedCount={props.hiddenDislikedCount}
        includeDisliked={props.includeDisliked}
        isSwapping={props.isSwapping}
        onClearFilter={props.onClearFilter}
        onShowDisliked={props.onShowDisliked}
      />
    );
  }
  return (
    <ul className={styles.candidateList}>
      {props.items.map((item) => (
        <CandidateCard
          key={item.dish.id}
          item={item}
          selected={props.selectedDishId === item.dish.id}
          isSwapping={props.isSwapping}
          onSelectDish={props.onSelectDish}
        />
      ))}
    </ul>
  );
}
