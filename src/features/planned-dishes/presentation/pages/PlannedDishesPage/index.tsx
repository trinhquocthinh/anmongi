import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { HttpRequestFn } from "../../../../../shared/api/httpClient";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { useMarketSwap } from "../../../application/useMarketSwap";
import { usePlannedDishes } from "../../../application/usePlannedDishes";
import { useSuggestions } from "../../../application/useSuggestions";
import { createPlannedDishesApi } from "../../../infrastructure/plannedDishesApi";
import { MarketSwapSheet } from "../../components/MarketSwapSheet";
import styles from "../../components/plannedDishes.module.css";
import { PlannedDishConflictSheet } from "./PlannedDishConflictSheet";
import { PlannedQueueSection } from "./PlannedQueueSection";
import { SuggestionsSection } from "./SuggestionsSection";

export interface PlannedDishesPageProps {
  request: HttpRequestFn;
  isReadOnly: boolean;
}

function PageTopNotices({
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
      {status ? (
        <p key={status.id} role="status" className={ui.statusToast}>
          {status.text}
        </p>
      ) : null}
      {bannerError ? (
        <div className={`${ui.actionAlert} ${styles.bannerRow}`}>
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

function PlannedDishesColumns({
  planned,
  suggestions,
  isReadOnly,
  queueFullNoticeId,
  queueHeadingRef,
  onSwapDish,
}: {
  planned: ReturnType<typeof usePlannedDishes>;
  suggestions: ReturnType<typeof useSuggestions>;
  isReadOnly: boolean;
  queueFullNoticeId: string;
  queueHeadingRef: RefObject<HTMLHeadingElement | null>;
  onSwapDish: ReturnType<typeof useMarketSwap>["openSwap"];
}) {
  const isAddLocked =
    planned.isQueueFull || planned.queue === null || planned.isSaving;
  return (
    <div className={styles.columns}>
      <PlannedQueueSection
        items={planned.queue?.items ?? null}
        isLoading={planned.isLoading}
        loadError={planned.loadError}
        isReadOnly={isReadOnly}
        isSaving={planned.isSaving}
        servingsError={planned.servingsError}
        headingRef={queueHeadingRef}
        onRetryLoad={planned.retryLoad}
        onChangeServings={(item, n) => void planned.updateServings(item, n)}
        onReorder={planned.reorderDishes}
        onRemove={planned.removeDish}
        onSwap={onSwapDish}
      />
      <SuggestionsSection
        role={suggestions.role}
        includeDisliked={suggestions.includeDisliked}
        items={suggestions.items}
        hiddenDislikedCount={suggestions.hiddenDislikedCount}
        isLoading={suggestions.isLoading}
        loadError={suggestions.error}
        actionError={planned.suggestionError}
        isReadOnly={isReadOnly}
        isAddLocked={isAddLocked}
        queueFullNoticeId={planned.isQueueFull ? queueFullNoticeId : undefined}
        onRoleChange={suggestions.setRole}
        onToggleDisliked={suggestions.setIncludeDisliked}
        onRetryLoad={suggestions.retry}
        onAddDish={(id, name) => void planned.addDish(id, name)}
      />
    </div>
  );
}

function PlannedDishesSheets({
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

function useHeadingFocusAfterClose(
  isAnySheetOpen: boolean,
  queueHeadingRef: RefObject<HTMLHeadingElement | null>,
) {
  const [focusRequest, setFocusRequest] = useState(0);
  const handledRef = useRef(0);
  useEffect(() => {
    if (!isAnySheetOpen && focusRequest > handledRef.current) {
      handledRef.current = focusRequest;
      queueHeadingRef.current?.focus();
    }
  }, [focusRequest, isAnySheetOpen, queueHeadingRef]);
  return () => setFocusRequest((n) => n + 1);
}

export function PlannedDishesPage({
  request,
  isReadOnly,
}: PlannedDishesPageProps) {
  const api = useMemo(() => createPlannedDishesApi(request), [request]);
  const planned = usePlannedDishes(api);
  const suggestions = useSuggestions(api);
  const queueHeadingRef = useRef<HTMLHeadingElement>(null);
  const queueFullNoticeId = useId();
  const marketSwap = useMarketSwap(api, {
    onSwapSuccess: (statusText) => {
      requestHeadingFocus();
      planned.reportStatus(statusText);
    },
    onSwapConflict: planned.reportConflict,
    onTargetGone: (message) => {
      requestHeadingFocus();
      planned.reportBannerError(message);
    },
  });
  const isAnySheetOpen =
    marketSwap.target !== null || planned.conflict !== null;
  const requestHeadingFocus = useHeadingFocusAfterClose(
    isAnySheetOpen,
    queueHeadingRef,
  );

  return (
    <div className={styles.page}>
      <PageTopNotices
        isQueueFull={planned.isQueueFull}
        queueFullNoticeId={queueFullNoticeId}
        status={planned.status}
        bannerError={planned.bannerError}
        canRetryBanner={planned.canRetryBanner}
        onRetryBanner={() => {
          queueHeadingRef.current?.focus();
          void planned.retryLastCommand();
        }}
      />
      <PlannedDishesColumns
        planned={planned}
        suggestions={suggestions}
        isReadOnly={isReadOnly}
        queueFullNoticeId={queueFullNoticeId}
        queueHeadingRef={queueHeadingRef}
        onSwapDish={marketSwap.openSwap}
      />
      <PlannedDishesSheets
        planned={planned}
        marketSwap={marketSwap}
        queueHeadingRef={queueHeadingRef}
        onConflictRetryDone={(shouldFocus) => {
          if (shouldFocus) requestHeadingFocus();
        }}
      />
    </div>
  );
}
