import { OfflinePlannedBadge } from "../../../../../shared/components/OfflineQueueNotice";
import type {
  DefrostReminderDto,
  PantryLotDto,
  PlannedDishDto,
} from "@trinhquocthinh/contracts";
import { Link } from "react-router";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { getErrorMessage } from "../../../../../shared/utils/errors/getErrorMessage";
import {
  buildHeroReadiness,
  getVietnamMealLabel,
} from "../../../domain/kitchenTodayMeta";
import styles from "../kitchenToday.module.css";
import { CheckCircleIcon, SkilletIcon, SnowflakeIcon } from "../TodayIcons";
import { HeroPhoto, HeroReadinessBar, HeroTopRow } from "./HeroParts";

export interface TodayHeroCardProps {
  reminder: DefrostReminderDto | null;
  nextDish: PlannedDishDto | null;
  pantryLots: readonly PantryLotDto[];
  isReadOnly: boolean;
  isSubmitting: boolean;
  error: unknown;
  canRetry: boolean;
  onMarkDone: () => void;
  onRetry: () => void;
  onOpenCheckIn: (plannedDishId: string, dishName: string) => void;
}

type HeroActionProps = Pick<
  TodayHeroCardProps,
  | "reminder"
  | "nextDish"
  | "isReadOnly"
  | "isSubmitting"
  | "onMarkDone"
  | "onOpenCheckIn"
>;

function ReminderActions({
  nextDish,
  isSubmitting,
  onMarkDone,
  onOpenCheckIn,
}: HeroActionProps) {
  return (
    <div className={styles.heroActions}>
      <button
        type="button"
        className={`${ui.primaryButton} ${styles.heroPrimaryBtn}`}
        aria-disabled={isSubmitting}
        onClick={onMarkDone}
      >
        <CheckCircleIcon />
        <span>Đã lấy ra rã đông</span>
      </button>
      {nextDish ? (
        <button
          type="button"
          className={`${ui.secondaryControl} ${styles.heroSecondaryBtn}`}
          onClick={() => onOpenCheckIn(nextDish.id, nextDish.dishSnapshot.name)}
        >
          <SkilletIcon />
          <span>Check-in đã nấu</span>
        </button>
      ) : (
        <Link
          to="/planned-dishes"
          className={`${ui.secondaryControl} ${styles.heroSecondaryBtn}`}
        >
          <span>Kéo món khác lên nấu trước</span>
        </Link>
      )}
    </div>
  );
}

function NextDishActions({ nextDish, onOpenCheckIn }: HeroActionProps) {
  if (!nextDish) return null;
  return (
    <div className={styles.heroActions}>
      <button
        type="button"
        className={`${ui.primaryButton} ${styles.heroPrimaryBtn}`}
        onClick={() => onOpenCheckIn(nextDish.id, nextDish.dishSnapshot.name)}
      >
        <SkilletIcon />
        <span>Check-in đã nấu</span>
      </button>
      <Link
        to="/planned-dishes"
        className={`${ui.secondaryControl} ${styles.heroSecondaryBtn}`}
      >
        Món sắp nấu
      </Link>
    </div>
  );
}

function HeroActions(props: HeroActionProps) {
  if (props.isReadOnly) return null;
  return props.reminder ? (
    <ReminderActions {...props} />
  ) : (
    <NextDishActions {...props} />
  );
}

function HeroCardError({
  error,
  canRetry,
  isSubmitting,
  onRetry,
}: Pick<
  TodayHeroCardProps,
  "error" | "canRetry" | "isSubmitting" | "onRetry"
>) {
  if (!error) return null;
  return (
    <div className={`${ui.actionAlert} ${styles.heroAlertRow}`}>
      <p role="alert" className={ui.captionText}>
        {getErrorMessage(error)}
      </p>
      {canRetry ? (
        <button
          type="button"
          className={ui.secondaryControl}
          aria-disabled={isSubmitting}
          onClick={onRetry}
        >
          Thử lại
        </button>
      ) : null}
    </div>
  );
}

export function TodayHeroCard(props: TodayHeroCardProps) {
  const { reminder, nextDish, pantryLots } = props;
  const dishName =
    reminder?.plannedDishName ?? nextDish?.dishSnapshot.name ?? "";
  const ingredientsText = reminder?.frozenIngredientLabels.join(", ");
  const readiness = buildHeroReadiness(nextDish, reminder, pantryLots);
  const servingsText = nextDish ? `${nextDish.servings} phần` : null;
  const mealText = servingsText
    ? `${getVietnamMealLabel()} · ${servingsText}`
    : getVietnamMealLabel();
  const isAllReady =
    readiness.totalCount > 0 && readiness.readyCount === readiness.totalCount;
  const subtitle = ingredientsText
    ? `Lấy ${ingredientsText} từ Ngăn đông sang Ngăn mát trước bữa ăn`
    : servingsText
      ? isAllReady
        ? `Chuẩn bị cho ${servingsText} · Sẵn sàng vào bếp`
        : `Chuẩn bị cho ${servingsText}`
      : null;

  return (
    <section
      className={styles.heroCard}
      aria-label={
        reminder ? "Nhắc rã đông và món kế tiếp" : "Món sắp nấu kế tiếp"
      }
    >
      <HeroTopRow hasReminder={Boolean(reminder)} />
      <div className={styles.heroMediaWrap}>
        <HeroPhoto dishId={nextDish?.dishId} dishName={dishName} />
        <div className={styles.heroDesktopScrim} aria-hidden="true" />
      </div>
      <div className={styles.heroContentPanel}>
        <div className={styles.heroDesktopMetaRow}>
          <span className={styles.heroDesktopBadge}>
            {reminder ? <SnowflakeIcon /> : null}
            <span>
              {reminder ? "Món #1 hôm nay · Nhớ rã đông" : "Món #1 hôm nay"}
            </span>
          </span>
          <span className={styles.heroDesktopTime}>{mealText}</span>
        </div>
        <div className={styles.heroTextBlock}>
          <h2 className={styles.heroDishTitle}>{dishName}</h2>
          <OfflinePlannedBadge plannedDishId={nextDish?.id} />
          {subtitle ? (
            <p className={styles.heroReminderText}>{subtitle}</p>
          ) : null}
        </div>
        <HeroReadinessBar
          pills={readiness.pills}
          readyCount={readiness.readyCount}
          totalCount={readiness.totalCount}
        />
        <HeroCardError {...props} />
        <HeroActions {...props} />
      </div>
    </section>
  );
}
