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
  useSoonItems: readonly PantryLotDto[],
): HeroReadinessSummary {
  const frozenLabels = new Set(
    (reminder?.frozenIngredientLabels ?? []).map((l) => l.toLowerCase()),
  );
  const pantryIds = new Set(
    useSoonItems.map((l) => l.ingredientId).filter(Boolean),
  );
  const pantryLabels = new Set(useSoonItems.map((l) => l.label.toLowerCase()));

  const mainIngredients = dish?.dishSnapshot.mainIngredients ?? [];
  if (mainIngredients.length === 0) {
    const fallback = (reminder?.frozenIngredientLabels ?? []).map((label) => ({
      label,
      ready: true,
    }));
    return {
      pills: fallback,
      readyCount: fallback.length,
      totalCount: fallback.length,
    };
  }

  const pills: HeroIngredientPill[] = mainIngredients.slice(0, 4).map((ing) => {
    const lower = ing.label.toLowerCase();
    const ready =
      frozenLabels.has(lower) ||
      pantryIds.has(ing.ingredientId) ||
      pantryLabels.has(lower);
    return { label: ing.label, ready };
  });

  const readyCount = pills.filter((p) => p.ready).length;
  return { pills, readyCount, totalCount: pills.length };
}
