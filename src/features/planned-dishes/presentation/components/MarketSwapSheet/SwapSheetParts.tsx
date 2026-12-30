import type { MarketIngredientGroup } from "@trinhquocthinh/contracts";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { MARKET_GROUP_OPTIONS } from "../../../domain/marketSwapMeta";
import sharedStyles from "../plannedDishes.module.css";
import styles from "./MarketSwapSheet.module.css";

export function InfoIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={styles.noticeIcon}
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4m0-4h.01" />
    </svg>
  );
}

export function MarketGroupChips({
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
      className={styles.chipRow}
    >
      {MARKET_GROUP_OPTIONS.map((option) => {
        const selected = marketGroup === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            aria-disabled={isSwapping}
            className={`${ui.chip} ${styles.groupChip} ${selected ? ui.chipSelected : ""} ${sharedStyles.controlLocked}`}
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

function SwapErrorBanner({
  swapError,
  canRetrySwap,
  isSwapping,
  onRetrySwap,
}: {
  swapError: string;
  canRetrySwap: boolean;
  isSwapping: boolean;
  onRetrySwap: () => void;
}) {
  return (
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
  );
}

function SelectionSummary({ name }: { name: string | null }) {
  return (
    <p className={styles.selectionSummary}>
      {name ? (
        <>
          <span className={styles.selectionLabel}>Đã chọn: </span>
          <strong className={styles.selectionDish}>{name}</strong>
        </>
      ) : (
        "Chạm vào 1 món ở trên để đổi"
      )}
    </p>
  );
}

export function SwapSheetFooter({
  selectedDishName,
  swapError,
  canRetrySwap,
  isSwapping,
  isConfirmLocked,
  onClose,
  onRetrySwap,
  onConfirmSwap,
}: {
  selectedDishName: string | null;
  swapError: string | null;
  canRetrySwap: boolean;
  isSwapping: boolean;
  isConfirmLocked: boolean;
  onClose: () => void;
  onRetrySwap: () => void;
  onConfirmSwap: () => void;
}) {
  return (
    <div className={styles.pinnedFooter}>
      {swapError ? (
        <SwapErrorBanner
          swapError={swapError}
          canRetrySwap={canRetrySwap}
          isSwapping={isSwapping}
          onRetrySwap={onRetrySwap}
        />
      ) : null}
      <div className={styles.footerRow}>
        <SelectionSummary name={selectedDishName} />
        <div className={styles.footerActions}>
          <button
            type="button"
            className={`${ui.secondaryControl} ${styles.cancelButton}`}
            disabled={isSwapping}
            onClick={onClose}
          >
            Hủy
          </button>
          <button
            type="button"
            className={`${ui.primaryButton} ${styles.confirmButton}`}
            aria-disabled={isConfirmLocked}
            onClick={() => {
              if (!isConfirmLocked) onConfirmSwap();
            }}
          >
            Đổi sang món này
          </button>
        </div>
      </div>
    </div>
  );
}
