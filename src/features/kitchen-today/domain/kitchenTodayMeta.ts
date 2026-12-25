import type {
  DefrostReminderDto,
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

export function formatDefrostReminderHeading(
  reminder: Pick<
    DefrostReminderDto,
    "plannedDishName" | "frozenIngredientLabels"
  >,
): string {
  const ingredients = reminder.frozenIngredientLabels.join(", ");
  return `${reminder.plannedDishName} · Lấy ${ingredients} từ ngăn đông xuống ngăn mát`;
}

export function pickNextPlannedDish(
  items: readonly PlannedDishDto[],
): PlannedDishDto | null {
  let next: PlannedDishDto | null = null;
  for (const item of items) {
    if (item.sortOrder === null) {
      continue;
    }
    if (next === null || item.sortOrder < (next.sortOrder ?? Infinity)) {
      next = item;
    }
  }
  return next;
}
