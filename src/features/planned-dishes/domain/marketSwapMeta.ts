import type {
  MarketIngredientGroup,
  SuggestionItemDto,
} from "@trinhquocthinh/contracts";

export const MARKET_GROUP_OPTIONS: ReadonlyArray<{
  value: MarketIngredientGroup;
  label: string;
}> = [
  { value: "FISH", label: "Cá" },
  { value: "PORK", label: "Heo" },
  { value: "CHICKEN", label: "Gà" },
  { value: "BEEF", label: "Bò" },
  { value: "EGG_TOFU", label: "Trứng–Đậu" },
  { value: "VEG", label: "Rau–Củ" },
];

const MS_PER_DAY = 86_400_000;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseIsoDateToUtcMs(isoDate: string): number | null {
  const match = ISO_DATE_RE.exec(isoDate);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Date.UTC(year, month - 1, day);
}

function getTodayIsoDateHcm(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function formatDaysSinceCooked(
  lastCookedDateHcm: string | null,
  reasons: SuggestionItemDto["reasons"],
  now: Date = new Date(),
): string | null {
  if (!lastCookedDateHcm) return null;
  const cookedMs = parseIsoDateToUtcMs(lastCookedDateHcm);
  const todayMs = parseIsoDateToUtcMs(getTodayIsoDateHcm(now));
  if (cookedMs === null || todayMs === null) return null;
  const days = Math.floor((todayMs - cookedMs) / MS_PER_DAY);
  if (days < 1) return null;
  const alreadyInReasons = reasons.some((reason) =>
    reason.text.toLowerCase().includes("ngày rồi chưa nấu"),
  );
  if (alreadyInReasons) return null;
  return `${days} ngày rồi chưa nấu`;
}
