import type {
  MarketIngredientGroup,
  SuggestionItemDto,
} from "@trinhquocthinh/contracts";
import { CardListSkeleton } from "../../../../../shared/components/QueryFeedback";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import sharedStyles from "../plannedDishes.module.css";
import { SuggestionDetails } from "../SuggestionDetails";
import styles from "./MarketSwapSheet.module.css";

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
    <div className={ui.card}>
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
      {props.items.map((item) => {
        const selected = props.selectedDishId === item.dish.id;
        return (
          <li
            key={item.dish.id}
            className={`${ui.card} ${styles.candidateCard} ${selected ? styles.candidateSelected : ""}`}
          >
            <button
              type="button"
              aria-pressed={selected}
              aria-disabled={props.isSwapping}
              className={styles.candidateTrigger}
              onClick={() => {
                if (!props.isSwapping) props.onSelectDish(item);
              }}
            >
              {item.dish.name}
            </button>
            <SuggestionDetails item={item} showDaysSinceCooked />
          </li>
        );
      })}
    </ul>
  );
}
