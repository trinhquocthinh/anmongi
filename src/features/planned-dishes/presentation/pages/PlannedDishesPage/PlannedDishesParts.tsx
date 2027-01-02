import { useEffect, useState, type RefObject } from "react";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import type { useMarketSwap } from "../../../application/useMarketSwap";
import type { usePlannedDishes } from "../../../application/usePlannedDishes";
import { MarketSwapSheet } from "../../components/MarketSwapSheet";
import styles from "../../components/plannedDishes.module.css";
import { PlannedDishConflictSheet } from "./PlannedDishConflictSheet";

export function PageIntroBar() {
  return (
    <div className={styles.introBar}>
      <p className={styles.introSubtitle}>
        Chọn 1–7 món linh hoạt không gắn ngày · Đổi món ngay tại chợ trong 15
        giây
      </p>
    </div>
  );
}

function StatusToast({ text }: { text: string }) {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsVisible(false), 6000);
    return () => window.clearTimeout(timer);
  }, []);

  if (!isVisible) return null;

  return (
    <p role="status" className={`${ui.statusToast} ${styles.statusToast}`}>
      {text}
    </p>
  );
}

export function PageTopNotices({
  isQueueFull,
  queueFullNoticeId,
  status,
  bannerError,
  canRetryBanner,
  onRetryBanner,
}: {
  isQueueFull: boolean;
  queueFullNoticeId: string;
  status: { id: number; text: string } | null;
  bannerError: string | null;
  canRetryBanner: boolean;
  onRetryBanner: () => void;
}) {
  return (
    <>
      {isQueueFull ? (
        <p id={queueFullNoticeId} className={styles.queueFullNotice}>
          Đã đủ 7 món. Check-in hoặc gỡ bớt 1 món để thêm món mới.
        </p>
      ) : null}
      {status ? <StatusToast key={status.id} text={status.text} /> : null}
      {bannerError ? (
        <div
          className={`${ui.actionAlert} ${styles.bannerRow} ${styles.stickyActionAlert}`}
        >
          <p role="alert" className={ui.captionText}>
            {bannerError}
          </p>
          {canRetryBanner ? (
            <button
              type="button"
              className={ui.secondaryControl}
              onClick={onRetryBanner}
            >
              Thử lại
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

export function PlannedDishesSheets({
  planned,
  marketSwap,
  queueHeadingRef,
  onConflictRetryDone,
}: {
  planned: ReturnType<typeof usePlannedDishes>;
  marketSwap: ReturnType<typeof useMarketSwap>;
  queueHeadingRef: RefObject<HTMLHeadingElement | null>;
  onConflictRetryDone: (shouldFocusHeading: boolean) => void;
}) {
  return (
    <>
      <MarketSwapSheet
        target={marketSwap.target}
        marketGroup={marketSwap.marketGroup}
        includeDisliked={marketSwap.includeDisliked}
        items={marketSwap.items}
        hiddenDislikedCount={marketSwap.hiddenDislikedCount}
        isLoading={marketSwap.isLoading}
        isPausedWithoutData={marketSwap.isPausedWithoutData}
        loadError={marketSwap.loadError}
        selectedDishId={marketSwap.selectedDishId}
        isSwapping={marketSwap.isSwapping}
        swapError={marketSwap.swapError}
        canRetrySwap={marketSwap.canRetrySwap}
        fallbackFocusRef={queueHeadingRef}
        onSelectMarketGroup={marketSwap.setMarketGroup}
        onToggleDisliked={marketSwap.setIncludeDisliked}
        onSelectDish={marketSwap.selectDish}
        onConfirmSwap={() => void marketSwap.confirmSwap()}
        onRetrySwap={() => void marketSwap.retrySwap()}
        onRetryLoad={marketSwap.retryLoad}
        onClose={marketSwap.closeSwap}
      />
      <PlannedDishConflictSheet
        conflict={planned.conflict}
        isSaving={planned.isSaving}
        fallbackFocusRef={queueHeadingRef}
        onRetry={() => {
          const type = planned.conflict?.intendedAction.type;
          const shouldFocusHeading = type === "remove" || type === "swap";
          void planned.retryConflict().then((ok) => {
            if (ok) onConflictRetryDone(shouldFocusHeading);
          });
        }}
        onDismiss={planned.dismissConflict}
      />
    </>
  );
}

export function QueueHeader({
  headingId,
  headingRef,
  itemCount,
  maxDishes,
  onCloseMobile,
}: {
  headingId: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  itemCount: number | null;
  maxDishes: number;
  onCloseMobile?: (() => void) | undefined;
}) {
  return (
    <>
      <span className={styles.sheetGrabber} aria-hidden="true" />
      <div className={styles.queueHeader}>
        <h2
          id={headingId}
          ref={headingRef}
          tabIndex={-1}
          className={styles.sectionHeading}
        >
          Món sắp nấu
        </h2>
        <div className={styles.queueHeaderRight}>
          {itemCount !== null ? (
            <span className={styles.queueCountPill}>
              {`${itemCount} / ${maxDishes} món`}
            </span>
          ) : null}
          {onCloseMobile ? (
            <button
              type="button"
              className={styles.sheetCloseBtn}
              aria-label="Đóng hàng đợi Món sắp nấu"
              onClick={onCloseMobile}
            >
              <span aria-hidden="true">✕</span>
            </button>
          ) : null}
        </div>
      </div>
      <p className={styles.queueSubtitle}>
        Không gắn ngày cứng · Kéo hoặc bấm ↑/↓ để đổi món nấu trước
      </p>
    </>
  );
}

export function QueueFooter({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <div className={styles.queueFooterNote}>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
        className={styles.queueFooterIcon}
      >
        <path d="M5 11h14l-1.5 9h-11zM9 11l3-6 3 6" />
      </svg>
      <span>{`Danh sách Đi chợ tự động cập nhật theo ${count} món này.`}</span>
    </div>
  );
}
