import type {
  MarketIngredientGroup,
  PlannedDishDto,
  SuggestionItemDto,
} from "@trinhquocthinh/contracts";
import type { RefObject } from "react";
import { BottomSheet } from "../../../../../shared/components/BottomSheet";
import { InlineErrorAlert } from "../../../../../shared/components/QueryFeedback";
import { ALLERGY_DISCLAIMER_TEXT } from "../../../../../shared/constants/allergyDisclaimer";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { MARKET_GROUP_OPTIONS } from "../../../domain/marketSwapMeta";
import sharedStyles from "../plannedDishes.module.css";
import { DislikedToggle } from "../SuggestionDetails";
import { CandidateListBody } from "./CandidateList";
import styles from "./MarketSwapSheet.module.css";

export interface MarketSwapSheetProps {
  target: PlannedDishDto | null;
  marketGroup: MarketIngredientGroup | null;
  includeDisliked: boolean;
  items: readonly SuggestionItemDto[] | null;
  hiddenDislikedCount: number;
  isLoading: boolean;
  loadError: unknown;
  selectedDishId: string | null;
  isSwapping: boolean;
  swapError: string | null;
  canRetrySwap: boolean;
  fallbackFocusRef?: RefObject<HTMLElement | null> | undefined;
  onSelectMarketGroup: (group: MarketIngredientGroup | null) => void;
  onToggleDisliked: (next: boolean) => void;
  onSelectDish: (item: SuggestionItemDto) => void;
  onConfirmSwap: () => void;
  onRetrySwap: () => void;
  onRetryLoad: () => void;
  onClose: () => void;
}

function MarketGroupChips({
  marketGroup,
  isSwapping,
  onSelect,
}: {
  marketGroup: MarketIngredientGroup | null;
  isSwapping: boolean;
  onSelect: (group: MarketIngredientGroup | null) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Lọc nhanh theo nguyên liệu tươi"
      className={sharedStyles.filterGroup}
    >
      {MARKET_GROUP_OPTIONS.map((option) => {
        const selected = marketGroup === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            aria-disabled={isSwapping}
            className={`${ui.chip} ${selected ? ui.chipSelected : ""} ${sharedStyles.controlLocked}`}
            onClick={() => {
              if (!isSwapping) onSelect(selected ? null : option.value);
            }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function SwapSheetFooter({
  swapError,
  canRetrySwap,
  isSwapping,
  isConfirmLocked,
  onRetrySwap,
  onConfirmSwap,
}: {
  swapError: string | null;
  canRetrySwap: boolean;
  isSwapping: boolean;
  isConfirmLocked: boolean;
  onRetrySwap: () => void;
  onConfirmSwap: () => void;
}) {
  return (
    <div className={styles.pinnedFooter}>
      {swapError ? (
        <div className={`${ui.actionAlert} ${sharedStyles.bannerRow}`}>
          <p role="alert" className={ui.captionText}>
            {swapError}
          </p>
          {canRetrySwap ? (
            <button
              type="button"
              className={ui.secondaryControl}
              aria-disabled={isSwapping}
              onClick={() => {
                if (!isSwapping) onRetrySwap();
              }}
            >
              Thử lại
            </button>
          ) : null}
        </div>
      ) : null}
      <button
        type="button"
        className={`${ui.primaryButton} ${styles.fullWidthPrimary}`}
        aria-disabled={isConfirmLocked}
        onClick={() => {
          if (!isConfirmLocked) onConfirmSwap();
        }}
      >
        Đổi sang món này
      </button>
    </div>
  );
}

function MarketSwapContent(props: MarketSwapSheetProps) {
  const isConfirmLocked = props.selectedDishId === null || props.isSwapping;
  const isEmptyWithHidden =
    props.items !== null &&
    props.items.length === 0 &&
    !props.includeDisliked &&
    props.hiddenDislikedCount > 0;
  const showFooterToggle =
    !isEmptyWithHidden &&
    (props.includeDisliked || (!props.isLoading && props.items !== null));

  return (
    <div className={styles.container}>
      <p className={`${ui.captionText} ${styles.pinnedDisclaimer}`}>
        {ALLERGY_DISCLAIMER_TEXT}
      </p>
      <p className={`${ui.captionText} ${styles.keepNotice}`}>
        Đồ bạn đã tick mua cho món cũ vẫn được giữ lại chờ cất tủ
      </p>
      <MarketGroupChips
        marketGroup={props.marketGroup}
        isSwapping={props.isSwapping}
        onSelect={props.onSelectMarketGroup}
      />
      {props.loadError ? (
        <InlineErrorAlert error={props.loadError} onRetry={props.onRetryLoad} />
      ) : null}
      <CandidateListBody
        items={props.items}
        isLoading={props.isLoading}
        marketGroup={props.marketGroup}
        hiddenDislikedCount={props.hiddenDislikedCount}
        includeDisliked={props.includeDisliked}
        selectedDishId={props.selectedDishId}
        isSwapping={props.isSwapping}
        onSelectDish={props.onSelectDish}
        onClearFilter={() => props.onSelectMarketGroup(null)}
        onShowDisliked={() => props.onToggleDisliked(true)}
      />
      {showFooterToggle ? (
        <DislikedToggle
          includeDisliked={props.includeDisliked}
          hiddenDislikedCount={props.hiddenDislikedCount}
          showLabel="Hiện món có người không ăn"
          isDisabled={props.isSwapping}
          onToggle={props.onToggleDisliked}
        />
      ) : null}
      <SwapSheetFooter
        swapError={props.swapError}
        canRetrySwap={props.canRetrySwap}
        isSwapping={props.isSwapping}
        isConfirmLocked={isConfirmLocked}
        onRetrySwap={props.onRetrySwap}
        onConfirmSwap={props.onConfirmSwap}
      />
    </div>
  );
}

export function MarketSwapSheet(props: MarketSwapSheetProps) {
  const title = props.target
    ? `Đổi món ${props.target.dishSnapshot.name} ngay tại chợ`
    : "";

  return (
    <BottomSheet
      open={props.target !== null}
      title={title}
      preventClose={props.isSwapping}
      fallbackFocusRef={props.fallbackFocusRef}
      onClose={props.onClose}
    >
      <MarketSwapContent {...props} />
    </BottomSheet>
  );
}
