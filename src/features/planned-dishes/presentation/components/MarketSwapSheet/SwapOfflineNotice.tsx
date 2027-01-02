import type { MarketSwapSheetProps } from "./index";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import sharedStyles from "../plannedDishes.module.css";
import styles from "./MarketSwapSheet.module.css";

export function SwapOfflineNotice(
  props: Pick<
    MarketSwapSheetProps,
    | "marketGroup"
    | "includeDisliked"
    | "isSwapping"
    | "onSelectMarketGroup"
    | "onToggleDisliked"
  >,
) {
  const filtered = props.marketGroup !== null || props.includeDisliked;
  return (
    <div className={styles.emptyCard}>
      <p role="status" className={sharedStyles.emptyText}>
        {filtered
          ? "Đang mất mạng nên chưa tải được món cho bộ lọc này. Bỏ lọc để xem các món đã tải sẵn."
          : "Đang mất mạng nên chưa tải được món thay thế. Có mạng lại, danh sách sẽ tự hiện."}
      </p>
      {filtered && (
        <div className={styles.emptyActions}>
          <button
            type="button"
            className={`${ui.secondaryControl} ${sharedStyles.controlLocked}`}
            aria-disabled={props.isSwapping}
            onClick={() => {
              if (props.isSwapping) return;
              props.onSelectMarketGroup(null);
              props.onToggleDisliked(false);
            }}
          >
            Bỏ lọc
          </button>
        </div>
      )}
    </div>
  );
}
