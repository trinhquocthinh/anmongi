import {
  defaultShelfLifeDays,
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

function addDaysToIsoDate(isoDate: string, days: number): string {
  const match = ISO_DATE_RE.exec(isoDate);
  if (!match) {
    return isoDate;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  const nextYear = String(utc.getUTCFullYear()).padStart(4, "0");
  const nextMonth = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const nextDay = String(utc.getUTCDate()).padStart(2, "0");
  return `${nextYear}-${nextMonth}-${nextDay}`;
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
  storageZone: StorageZone;
  packageExpiryDate: string;
  todayIso?: string;
}): string | null {
  const trimmedExpiry = params.packageExpiryDate.trim();
  if (ISO_DATE_RE.test(trimmedExpiry)) {
    return trimmedExpiry;
  }
  if (!params.categoryCode) {
    return null;
  }
  const days = defaultShelfLifeDays(params.categoryCode, params.storageZone);
  if (days === undefined) {
    return null;
  }
  return addDaysToIsoDate(params.todayIso ?? getVietnamTodayIso(), days);
}
