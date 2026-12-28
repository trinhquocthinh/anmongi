import { pantryProducts } from "./pantryVocabulary";
import { describe, expect, it } from "vitest";
import {
  computePreviewReviewDate,
  formatDayMonth,
  getVietnamTodayIso,
} from "./pantryDates";

describe("pantryDates và mốc kiểm tra dự kiến", () => {
  it("[SPEC-013] TC-149 tính đúng ngày hôm nay theo Asia/Ho_Chi_Minh khi 23:30 UTC đã sang ngày mới ở VN", () => {
    const lateUtc = new Date("2026-12-31T23:30:00Z");
    expect(getVietnamTodayIso(lateUtc)).toBe("2027-01-01");
  });

  it("[SPEC-013] TC-149 cộng ngày qua cuối tháng và qua năm không lệch múi giờ", () => {
    expect(
      computePreviewReviewDate({
        categoryCode: "RAW_MEAT_SEAFOOD",
        storageZone: "CHILLER",
        packageExpiryDate: "",
        todayIso: "2026-12-30",
      }),
    ).toBe("2027-01-01");
    expect(
      computePreviewReviewDate({
        categoryCode: "HARDY_VEG_FRUIT",
        storageZone: "CHILLER",
        packageExpiryDate: "",
        todayIso: "2026-12-28",
      }),
    ).toBe("2027-01-04");
    expect(
      computePreviewReviewDate({
        categoryCode: "LEAFY_VEG_TOFU",
        storageZone: "CHILLER",
        packageExpiryDate: "",
        todayIso: "2026-02-27",
      }),
    ).toBe("2026-03-02");
    expect(formatDayMonth("2027-01-04")).toBe("04/01");
  });

  it("[SPEC-013] TC-149 tính mốc kiểm tra dự kiến đúng cho ngăn mát, ngăn đông, bên ngoài và ngày in trên bao bì", () => {
    // RAW_MEAT_SEAFOOD: mát/ngoài 2 ngày, đông 14 ngày
    expect(
      computePreviewReviewDate({
        categoryCode: "RAW_MEAT_SEAFOOD",
        storageZone: "CHILLER",
        packageExpiryDate: "",
        todayIso: "2026-12-25",
      }),
    ).toBe("2026-12-27");

    expect(
      computePreviewReviewDate({
        categoryCode: "RAW_MEAT_SEAFOOD",
        storageZone: "FREEZER",
        packageExpiryDate: "",
        todayIso: "2026-12-25",
      }),
    ).toBe("2027-01-08");

    expect(
      computePreviewReviewDate({
        categoryCode: "RAW_MEAT_SEAFOOD",
        storageZone: "PANTRY_AMBIENT",
        packageExpiryDate: "",
        todayIso: "2026-12-25",
      }),
    ).toBe("2026-12-27");

    expect(
      computePreviewReviewDate({
        categoryCode: "RAW_MEAT_SEAFOOD",
        storageZone: "CHILLER",
        packageExpiryDate: "2027-01-15",
        todayIso: "2026-12-25",
      }),
    ).toBe("2027-01-15");
  });
});

it.each([
  ["Đùi gà", "CHILLER", null, "2027-05-12", "TC-149"],
  ["Cá basa", "CHILLER", null, "2027-05-11", "TC-149"],
  ["Khoai tây", "PANTRY_AMBIENT", null, "2027-05-24", "TC-149"],
  ["Khoai tây", "CHILLER", null, "2027-05-17", "TC-150"],
  ["Đùi gà", "CHILLER", "2027-05-15", "2027-05-15", "TC-151"],
] as const)(
  "[SPEC-013] %s ở %s với ngày gói %s → %s (%s)",
  (...[name, storageZone, packageExpiryDate, expected]) => {
    const product = pantryProducts.find((p) => p.name === name);
    expect(product).toBeDefined();
    if (!product) throw new Error("Thiếu món trong danh mục");
    expect(
      computePreviewReviewDate({
        categoryCode: product.categoryCode,
        product,
        storageZone,
        packageExpiryDate,
        todayIso: "2027-05-10",
      }),
    ).toBe(expected);
  },
);
