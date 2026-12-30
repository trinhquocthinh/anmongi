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
import { DislikedToggle } from "../SuggestionDetails";
import { CandidateListBody } from "./CandidateList";
import styles from "./MarketSwapSheet.module.css";
import { InfoIcon, MarketGroupChips, SwapSheetFooter } from "./SwapSheetParts";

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

function SwapTopNotices() {
  return (
    <>
      <div className={styles.pinnedDisclaimer}>
        <InfoIcon />
        <p className={ui.captionText}>{ALLERGY_DISCLAIMER_TEXT}</p>
      </div>
      <div className={styles.keepNotice}>
        <InfoIcon />
        <p className={ui.captionText}>
          Đồ bạn đã tick mua cho món cũ vẫn được giữ lại chờ cất tủ
        </p>
      </div>
    </>
  );
}

function MarketSwapContent(props: MarketSwapSheetProps) {
  const isConfirmLocked = props.selectedDishId === null || props.isSwapping;
  const selectedDishName =
    props.items?.find((item) => item.dish.id === props.selectedDishId)?.dish
      .name ?? null;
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
      <SwapTopNotices />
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
        selectedDishName={selectedDishName}
        swapError={props.swapError}
        canRetrySwap={props.canRetrySwap}
        isSwapping={props.isSwapping}
        isConfirmLocked={isConfirmLocked}
        onClose={props.onClose}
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
      headerBadge="≤ 15 giây"
      preventClose={props.isSwapping}
      desktopVariant="modal"
      modalWidth="md"
      fallbackFocusRef={props.fallbackFocusRef}
      onClose={props.onClose}
    >
      <MarketSwapContent {...props} />
    </BottomSheet>
  );
}
