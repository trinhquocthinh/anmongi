import {
  resolvePantryReviewDate,
  type PantryProduct,
  type ShelfLifeCategoryCode,
  type StorageZone,
} from "@trinhquocthinh/contracts";

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function getVietnamTodayIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

export function formatDayMonth(isoDate: string): string {
  const match = ISO_DATE_RE.exec(isoDate);
  if (!match) {
    return isoDate;
  }
  return `${match[3]}/${match[2]}`;
}

export function computePreviewReviewDate(params: {
  categoryCode: ShelfLifeCategoryCode | null;
  storageZone: StorageZone | null;
  product?: PantryProduct | null;
  packageExpiryDate: string | null;
  todayIso?: string;
}): string | null {
  if (!params.categoryCode || !params.storageZone) return null;
  return resolvePantryReviewDate({
    today: params.todayIso ?? getVietnamTodayIso(),
    categoryCode: params.categoryCode,
    storageZone: params.storageZone,
    product: params.product ?? null,
    packageExpiryDate: params.packageExpiryDate?.trim() || null,
  });
}
