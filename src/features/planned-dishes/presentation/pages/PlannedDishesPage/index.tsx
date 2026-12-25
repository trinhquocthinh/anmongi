import { useId, useMemo, useRef, type RefObject } from "react";
import type { HttpRequestFn } from "../../../../../shared/api/httpClient";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { usePlannedDishes } from "../../../application/usePlannedDishes";
import { useSuggestions } from "../../../application/useSuggestions";
import { createPlannedDishesApi } from "../../../infrastructure/plannedDishesApi";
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
}: {
  planned: ReturnType<typeof usePlannedDishes>;
  suggestions: ReturnType<typeof useSuggestions>;
  isReadOnly: boolean;
  queueFullNoticeId: string;
  queueHeadingRef: RefObject<HTMLHeadingElement | null>;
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

export function PlannedDishesPage({
  request,
  isReadOnly,
}: PlannedDishesPageProps) {
  const api = useMemo(() => createPlannedDishesApi(request), [request]);
  const planned = usePlannedDishes(api);
  const suggestions = useSuggestions(api);
  const queueHeadingRef = useRef<HTMLHeadingElement>(null);
  const queueFullNoticeId = useId();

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
      />
      <PlannedDishConflictSheet
        conflict={planned.conflict}
        isSaving={planned.isSaving}
        fallbackFocusRef={queueHeadingRef}
        onRetry={() => {
          const wasRemove = planned.conflict?.intendedAction.type === "remove";
          void planned.retryConflict().then((ok) => {
            if (ok && wasRemove) queueHeadingRef.current?.focus();
          });
        }}
        onDismiss={planned.dismissConflict}
      />
    </div>
  );
}
