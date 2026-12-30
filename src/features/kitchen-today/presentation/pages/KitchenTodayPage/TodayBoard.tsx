import { Link } from "react-router";
import {
  CardListSkeleton,
  InlineErrorAlert,
} from "../../../../../shared/components/QueryFeedback";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { getVietnamTodayIso } from "../../../../pantry-lots/domain/pantryDates";
import type { useKitchenToday } from "../../../application/useKitchenToday";
import styles from "../../components/kitchenToday.module.css";
import { TodayHeroCard } from "../../components/TodayHeroCard";
import { TodaySuggestionsSection } from "../../components/TodaySuggestionsSection";
import { TodayUpcomingCard } from "../../components/TodayUpcomingCard";
import { TodayUseSoonTray } from "../../components/TodayUseSoonTray";
const LOADING_LABEL = "Đang tải việc bếp hôm nay";

function TodayEmptyCard() {
  return (
    <section className={styles.emptyCard} aria-label="Bếp nhà hôm nay">
      <div className={styles.emptyIconBadge} aria-hidden="true">
        <img
          src="/nav-icons/today.webp"
          alt=""
          width={56}
          height={56}
          className={styles.heroFallbackIcon}
        />
      </div>
      <h2 className={styles.emptyHeading}>Hôm nay bếp nhà chưa có việc gấp.</h2>
      <p className={styles.emptySubtext}>
        Chọn vài món cho thực đơn sắp nấu để anmongi nhắc rã đông và lên danh
        sách đi chợ giúp bạn.
      </p>
      <Link
        to="/planned-dishes"
        className={`${ui.primaryButton} ${styles.emptyPrimaryLink}`}
      >
        Xem gợi ý & Chọn món
      </Link>
    </section>
  );
}

export function TodayErrors({
  today,
}: {
  today: ReturnType<typeof useKitchenToday>;
}) {
  if (today.isBothMainError) {
    return (
      <InlineErrorAlert error={today.reminderError} onRetry={today.retryMain} />
    );
  }
  if (today.reminderError) {
    return (
      <InlineErrorAlert
        error={today.reminderError}
        onRetry={today.retryReminder}
      />
    );
  }
  return today.queueError ? (
    <InlineErrorAlert error={today.queueError} onRetry={today.retryQueue} />
  ) : null;
}

function HeroSlotContent({
  today,
  isReadOnly,
  onOpenCheckIn,
}: {
  today: ReturnType<typeof useKitchenToday>;
  isReadOnly: boolean;
  onOpenCheckIn: (plannedDishId: string, dishName: string) => void;
}) {
  return (
    <div className={styles.heroSlot}>
      {today.reminder || today.nextDish ? (
        <TodayHeroCard
          reminder={today.reminder}
          nextDish={today.nextDish}
          useSoonItems={today.useSoonItems}
          isReadOnly={isReadOnly}
          isSubmitting={today.isMarkingDone}
          error={today.cardError}
          canRetry={today.canRetryCard}
          onMarkDone={() => void today.markDefrostDone()}
          onRetry={() => void today.markDefrostDone()}
          onOpenCheckIn={onOpenCheckIn}
        />
      ) : null}
      {today.isQueueLoading ? (
        <CardListSkeleton
          count={today.reminder ? 1 : 2}
          label={LOADING_LABEL}
        />
      ) : null}
      {today.isEmpty ? <TodayEmptyCard /> : null}
    </div>
  );
}

export function TodayBoard({
  today,
  isReadOnly,
  queuedDishIds,
  onViewAllPantry,
  onOpenCheckIn,
}: {
  today: ReturnType<typeof useKitchenToday>;
  isReadOnly: boolean;
  queuedDishIds: ReadonlySet<string>;
  onViewAllPantry: () => void;
  onOpenCheckIn: (plannedDishId: string, dishName: string) => void;
}) {
  return (
    <div className={styles.boardGrid}>
      <HeroSlotContent
        today={today}
        isReadOnly={isReadOnly}
        onOpenCheckIn={onOpenCheckIn}
      />
      {today.queueItems.length > 0 ? (
        <div className={styles.upcomingSlot}>
          <TodayUpcomingCard
            items={today.queueItems}
            isReadOnly={isReadOnly}
            isMutating={today.isMutatingQueue}
            onReorder={(index, dir) => void today.reorderDish(index, dir)}
          />
        </div>
      ) : null}
      <div className={styles.useSoonSlot}>
        <TodayUseSoonTray
          items={today.useSoonItems}
          overflowCount={today.useSoonOverflowCount}
          todayIso={getVietnamTodayIso()}
          error={today.useSoonError}
          onRetry={today.retryUseSoon}
          onViewAll={onViewAllPantry}
        />
      </div>
      <div className={styles.suggestionsSlot}>
        <TodaySuggestionsSection
          items={today.suggestions}
          hasAnySuggestions={today.hasAnySuggestions}
          filter={today.suggestionFilter}
          onChangeFilter={today.setSuggestionFilter}
          queuedDishIds={queuedDishIds}
          isQueueFull={today.queueItems.length >= 7}
          isReadOnly={isReadOnly}
          addingDishId={today.addingDishId}
          onAddSuggestion={(id, name) => void today.addSuggestion(id, name)}
        />
      </div>
    </div>
  );
}
