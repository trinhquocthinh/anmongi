import type {
  DefrostReminderDto,
  PantryLotDto,
  PlannedDishDto,
} from "@trinhquocthinh/contracts";

function getVietnamHour(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const hourStr = parts.find((part) => part.type === "hour")?.value ?? "0";
  return Number(hourStr);
}

export function getVietnamGreeting(now: Date = new Date()): string {
  const hour = getVietnamHour(now);
  if (hour >= 4 && hour <= 10) {
    return "Chào buổi sáng";
  }
  if (hour >= 11 && hour <= 12) {
    return "Chào buổi trưa";
  }
  if (hour >= 13 && hour <= 17) {
    return "Chào buổi chiều";
  }
  return "Chào buổi tối";
}

export function getVietnamMealLabel(now: Date = new Date()): string {
  const hour = getVietnamHour(now);
  if (hour >= 4 && hour <= 10) return "Bữa sáng";
  if (hour >= 11 && hour <= 14) return "Bữa trưa";
  return "Bữa tối";
}

export function getVietnamShortDate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
  }).formatToParts(now);
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const normalizedWeekday =
    weekday.length > 0 ? weekday[0]!.toUpperCase() + weekday.slice(1) : "";
  return normalizedWeekday
    ? `${normalizedWeekday}, ${day}/${month}`
    : `${day}/${month}`;
}

export function formatDefrostReminderHeading(
  reminder: Pick<
    DefrostReminderDto,
    "plannedDishName" | "frozenIngredientLabels"
  >,
): string {
  const ingredients = reminder.frozenIngredientLabels.join(", ");
  return `${reminder.plannedDishName} · Lấy ${ingredients} từ ngăn đông xuống ngăn mát`;
}

export function sortPlannedDishes(
  items: readonly PlannedDishDto[],
): PlannedDishDto[] {
  return [...items]
    .filter((item) => item.sortOrder !== null)
    .sort((a, b) => (a.sortOrder ?? Infinity) - (b.sortOrder ?? Infinity));
}

export interface HeroIngredientPill {
  readonly label: string;
  readonly ready: boolean;
}

export interface HeroReadinessSummary {
  readonly pills: HeroIngredientPill[];
  readonly readyCount: number;
  readonly totalCount: number;
}

export function buildHeroReadiness(
  dish: PlannedDishDto | null,
  reminder: DefrostReminderDto | null,
  pantryLots: readonly PantryLotDto[],
): HeroReadinessSummary {
  const hasReminder = reminder !== null;
  const frozenLabels = new Set(
    (reminder?.frozenIngredientLabels ?? []).map((l) => l.toLowerCase()),
  );
  const readyIds = new Set<string>();
  const readyLabels = new Set<string>();
  const reviewIds = new Set<string>();
  const reviewLabels = new Set<string>();

  for (const lot of pantryLots) {
    const lower = lot.label.toLowerCase();
    if (lot.derivedStatus === "REVIEW") {
      if (lot.ingredientId) reviewIds.add(lot.ingredientId);
      reviewLabels.add(lower);
    } else if (lot.storageZone !== "FREEZER" || hasReminder) {
      // Đồ ngăn đông chỉ tính sẵn khi đã có nhắc rã đông
      if (lot.ingredientId) readyIds.add(lot.ingredientId);
      readyLabels.add(lower);
    }
  }

  const mainIngredients = dish?.dishSnapshot.mainIngredients ?? [];
  if (mainIngredients.length === 0) {
    const fallback = (reminder?.frozenIngredientLabels ?? []).map((label) => {
      const lower = label.toLowerCase();
      const onlyReview = reviewLabels.has(lower) && !readyLabels.has(lower);
      return { label, ready: !onlyReview };
    });
    return {
      pills: fallback,
      readyCount: fallback.filter((p) => p.ready).length,
      totalCount: fallback.length,
    };
  }

  const evaluated: HeroIngredientPill[] = mainIngredients.map((ing) => {
    const lower = ing.label.toLowerCase();
    const hasReadyLot =
      readyIds.has(ing.ingredientId) || readyLabels.has(lower);
    const hasReviewLot =
      reviewIds.has(ing.ingredientId) || reviewLabels.has(lower);
    // Lô duy nhất đang chờ xem lại (REVIEW) chưa đủ tin cậy để báo sẵn sàng
    const onlyReview = hasReviewLot && !hasReadyLot;
    const ready = !onlyReview && (frozenLabels.has(lower) || hasReadyLot);
    return { label: ing.label, ready };
  });

  const readyCount = evaluated.filter((p) => p.ready).length;
  return {
    pills: evaluated.slice(0, 4),
    readyCount,
    totalCount: evaluated.length,
  };
}
