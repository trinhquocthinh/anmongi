import type {
  LotSize,
  PantryLotStatus,
  ShelfLifeCategoryCode,
  StorageZone,
} from "@trinhquocthinh/contracts";
import { formatDayMonth } from "./pantryDates";

export interface CategoryOptionMeta {
  readonly code: ShelfLifeCategoryCode;
  readonly label: string;
  readonly example: string | null;
}

export const CATEGORY_OPTIONS: readonly CategoryOptionMeta[] = [
  {
    code: "RAW_MEAT_SEAFOOD",
    label: "Thịt tươi, cá, hải sản",
    example: "thịt heo, ức gà, cá, tôm",
  },
  {
    code: "FROZEN_PORTION",
    label: "Đồ sơ chế / thịt cá cấp đông sẵn",
    example: null,
  },
  {
    code: "LEAFY_VEG_TOFU",
    label: "Rau ăn lá, nấm, đậu phụ tươi",
    example: null,
  },
  {
    code: "HARDY_VEG_FRUIT",
    label: "Củ quả",
    example: "cà rốt, cà chua, bí, bắp cải, khoai tây",
  },
  {
    code: "EGGS_DAIRY_CHILLED",
    label: "Trứng, sữa tươi mở nắp, giò chả, đồ mát đóng gói",
    example: null,
  },
  {
    code: "FRESH_HERB_CONDIMENT",
    label: "Gia vị tươi cánh tủ",
    example: "ớt, chanh, hành lá, ngò, gừng, sả",
  },
];

export const STORAGE_ZONE_LABELS: Readonly<Record<StorageZone, string>> = {
  CHILLER: "Ngăn mát",
  FREEZER: "Ngăn đông",
  PANTRY_AMBIENT: "Bên ngoài",
};

export const LOT_SIZE_LABELS: Readonly<Record<LotSize, string>> = {
  SINGLE_MEAL: "1 bữa",
  MULTI_MEAL: "Nhiều bữa",
};

export const PANTRY_DISCLAIMER_TEXT =
  "Mốc nhắc nhà mình xem lại đồ bảo quản thường, không phải hạn cam kết an toàn thực phẩm";

export const PANTRY_INPUT_PRIVACY_HINT =
  "Chỉ ghi tên món hoặc đồ cần mua; không ghi bệnh lý, dị ứng hay tên thuốc của người trong nhà.";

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
