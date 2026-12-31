import type { PantryLotStatus } from "@trinhquocthinh/contracts";
import { formatDayMonth } from "./pantryDates";
export {
  CATEGORY_OPTIONS,
  STORAGE_ZONE_LABELS,
  LOT_SIZE_LABELS,
  PANTRY_DISCLAIMER_TEXT,
  PANTRY_INPUT_PRIVACY_HINT,
} from "../../../shared/constants/pantryLabels";
export interface LotStatusBadge {
  readonly tone: "stored" | "useSoon" | "review";
  readonly icon: "box" | "clock" | "eye";
  readonly text: string;
}

export function getLotStatusBadge(
  status: PantryLotStatus,
  reviewDate: string,
  todayIso: string,
): LotStatusBadge {
  const dayMonth = formatDayMonth(reviewDate);
  if (status === "USE_SOON") {
    return {
      tone: "useSoon",
      icon: "clock",
      text:
        reviewDate === todayIso
          ? "Mốc kiểm tra hôm nay"
          : `Cần dùng sớm · Mốc ${dayMonth}`,
    };
  }
  if (status === "REVIEW") {
    return {
      tone: "review",
      icon: "eye",
      text: `Chưa rõ · Qua mốc ${dayMonth}`,
    };
  }
  return {
    tone: "stored",
    icon: "box",
    text: `Đã cất · Mốc kiểm tra ${dayMonth}`,
  };
}
