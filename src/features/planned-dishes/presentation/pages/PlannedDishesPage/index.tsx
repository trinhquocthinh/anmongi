import type { PlannedDishDto } from "@trinhquocthinh/contracts";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { HttpRequestFn } from "../../../../../shared/api/httpClient";
import type { RouteNotice } from "../../../../../shared/utils/routeNotice";
import { createCheckInApi } from "../../../../kitchen-checkin/infrastructure/checkInApi";
import { CheckInModal } from "../../../../kitchen-checkin/presentation/components/CheckInModal";
import { useMarketSwap } from "../../../application/useMarketSwap";
import { usePlannedDishes } from "../../../application/usePlannedDishes";
import { useSuggestions } from "../../../application/useSuggestions";
import { MAX_PLANNED_DISHES } from "../../../domain/plannedDishReorder";
import { createPlannedDishesApi } from "../../../infrastructure/plannedDishesApi";
import styles from "../../components/plannedDishes.module.css";
import { focusQueueHeading, useQueueFocus } from "./useQueueFocus";
import { MobileQueueTray } from "./MobileQueueTray";
import {
  PageIntroBar,
  PageTopNotices,
  PlannedDishesSheets,
} from "./PlannedDishesParts";
import { PlannedQueueSection } from "./PlannedQueueSection";
import { SuggestionsSection } from "./SuggestionsSection";

export interface PlannedDishesPageProps {
  request: HttpRequestFn;
  isReadOnly: boolean;
}

interface PlannedDishesColumnsProps {
  planned: ReturnType<typeof usePlannedDishes>;
  suggestions: ReturnType<typeof useSuggestions>;
  isReadOnly: boolean;
  queueFullNoticeId: string;
  queueHeadingRef: RefObject<HTMLHeadingElement | null>;
  isMobileQueueOpen: boolean;
  onCloseMobileQueue: () => void;
  onSwapDish: ReturnType<typeof useMarketSwap>["openSwap"];
  onCheckInDish: (item: PlannedDishDto) => void;
}

function PlannedDishesColumns(props: PlannedDishesColumnsProps) {
  const { planned, suggestions, isReadOnly } = props;
  const isAddLocked =
    planned.isQueueFull || planned.queue === null || planned.isSaving;
  const queuedDishIds = useMemo(
    () => new Set((planned.queue?.items ?? []).map((item) => item.dishId)),
    [planned.queue?.items],
  );
  return (
    <div className={styles.columns}>
      <PlannedQueueSection
        items={planned.queue?.items ?? null}
        isLoading={planned.isLoading}
        loadError={planned.loadError}
        isReadOnly={isReadOnly}
        isSaving={planned.isSaving}
        servingsError={planned.servingsError}
        headingRef={props.queueHeadingRef}
        isMobileOpen={props.isMobileQueueOpen}
        onCloseMobile={props.onCloseMobileQueue}
        onRetryLoad={planned.retryLoad}
        onChangeServings={(item, n) => void planned.updateServings(item, n)}
        onReorder={planned.reorderDishes}
        onRemove={planned.removeDish}
        onSwap={props.onSwapDish}
        onCheckIn={props.onCheckInDish}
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
        queuedDishIds={queuedDishIds}
        queueFullNoticeId={
          planned.isQueueFull ? props.queueFullNoticeId : undefined
        }
        onRoleChange={suggestions.setRole}
        onToggleDisliked={suggestions.setIncludeDisliked}
        onRetryLoad={suggestions.retry}
        onAddDish={(id, name) => void planned.addDish(id, name)}
      />
    </div>
  );
}

function useHeadingFocusAfterClose(
  isAnySheetOpen: boolean,
  queueHeadingRef: RefObject<HTMLHeadingElement | null>,
  queueTrayRef: RefObject<HTMLButtonElement | null>,
) {
  const [focusRequest, setFocusRequest] = useState(0);
  const handledRef = useRef(0);
  useEffect(() => {
    if (!isAnySheetOpen && focusRequest > handledRef.current) {
      handledRef.current = focusRequest;
      focusQueueHeading(queueHeadingRef, queueTrayRef);
    }
  }, [focusRequest, isAnySheetOpen, queueHeadingRef, queueTrayRef]);
  return () => setFocusRequest((n) => n + 1);
}

function usePlannedDishesState(request: HttpRequestFn) {
  const api = useMemo(() => createPlannedDishesApi(request), [request]);
  const planned = usePlannedDishes(api);
  const suggestions = useSuggestions(api);
  const queueHeadingRef = useRef<HTMLHeadingElement>(null);
  const queueTrayRef = useRef<HTMLButtonElement>(null);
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
  const requestHeadingFocus = useHeadingFocusAfterClose(
    marketSwap.target !== null || planned.conflict !== null,
    queueHeadingRef,
    queueTrayRef,
  );
  return {
    planned,
    suggestions,
    marketSwap,
    queueHeadingRef,
    queueTrayRef,
    requestHeadingFocus,
  };
}

function usePlannedCheckIn(
  request: HttpRequestFn,
  planned: ReturnType<typeof usePlannedDishes>,
  setIsMobileQueueOpen: (open: boolean) => void,
) {
  const api = useMemo(() => createCheckInApi(request), [request]);
  const [target, setTarget] = useState<PlannedDishDto | null>(null);
  return {
    onCheckInDish: (item: PlannedDishDto) => {
      setIsMobileQueueOpen(false);
      setTarget(item);
    },
    modalProps: {
      api,
      plannedDishId: target?.id ?? null,
      dishName: target?.dishSnapshot.name,
      onClose: () => setTarget(null),
      onComplete: (notice: RouteNotice) => {
        if (notice.tone === "success") planned.reportStatus(notice.text);
        else planned.reportBannerError(notice.text);
      },
    },
  };
}

function PlannedPageNotices({
  planned,
  queueFullNoticeId,
  queueHeadingRef,
  queueTrayRef,
}: {
  planned: ReturnType<typeof usePlannedDishes>;
  queueFullNoticeId: string;
  queueHeadingRef: RefObject<HTMLHeadingElement | null>;
  queueTrayRef: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <PageTopNotices
      isQueueFull={planned.isQueueFull}
      queueFullNoticeId={queueFullNoticeId}
      status={planned.status}
      bannerError={planned.bannerError}
      canRetryBanner={planned.canRetryBanner}
      onRetryBanner={() => {
        focusQueueHeading(queueHeadingRef, queueTrayRef);
        void planned.retryLastCommand();
      }}
    />
  );
}

export function PlannedDishesPage({
  request,
  isReadOnly,
}: PlannedDishesPageProps) {
  const {
    planned,
    suggestions,
    marketSwap,
    queueHeadingRef,
    queueTrayRef,
    requestHeadingFocus,
  } = usePlannedDishesState(request);
  const queueFullNoticeId = useId();
  const [isMobileQueueOpen, setIsMobileQueueOpen] = useState(false);
  const checkIn = usePlannedCheckIn(request, planned, setIsMobileQueueOpen);
  useQueueFocus(isMobileQueueOpen, queueHeadingRef, queueTrayRef);

  return (
    <div className={styles.page}>
      <PageIntroBar />
      <PlannedPageNotices
        planned={planned}
        queueFullNoticeId={queueFullNoticeId}
        queueHeadingRef={queueHeadingRef}
        queueTrayRef={queueTrayRef}
      />
      <PlannedDishesColumns
        planned={planned}
        suggestions={suggestions}
        isReadOnly={isReadOnly}
        queueFullNoticeId={queueFullNoticeId}
        queueHeadingRef={queueHeadingRef}
        isMobileQueueOpen={isMobileQueueOpen}
        onCloseMobileQueue={() => setIsMobileQueueOpen(false)}
        onSwapDish={marketSwap.openSwap}
        onCheckInDish={checkIn.onCheckInDish}
      />
      <MobileQueueTray
        buttonRef={queueTrayRef}
        items={planned.queue?.items ?? null}
        maxDishes={MAX_PLANNED_DISHES}
        isOpen={isMobileQueueOpen}
        onOpen={() => setIsMobileQueueOpen(true)}
      />
      <PlannedDishesSheets
        planned={planned}
        marketSwap={marketSwap}
        queueHeadingRef={queueHeadingRef}
        onConflictRetryDone={(shouldFocus) => {
          if (shouldFocus) requestHeadingFocus();
        }}
      />
      <CheckInModal
        {...checkIn.modalProps}
        isReadOnly={isReadOnly}
        fallbackFocusRef={queueHeadingRef}
      />
    </div>
  );
}
