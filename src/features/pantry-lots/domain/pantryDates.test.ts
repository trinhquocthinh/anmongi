import { describe, expect, it } from "vitest";
import {
  computePreviewReviewDate,
  formatDayMonth,
  getVietnamTodayIso,
} from "./pantryDates";
import { matchIngredientId } from "./quickAddLotDraft";

describe("pantryDates và mốc kiểm tra dự kiến", () => {
  it("tính đúng ngày hôm nay theo Asia/Ho_Chi_Minh khi 23:30 UTC đã sang ngày mới ở VN", () => {
    const lateUtc = new Date("2026-12-31T23:30:00Z");
    expect(getVietnamTodayIso(lateUtc)).toBe("2027-01-01");
  });

  it("cộng ngày qua cuối tháng và qua năm không lệch múi giờ", () => {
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

  it("tính mốc kiểm tra dự kiến đúng cho ngăn mát, ngăn đông, bên ngoài và ngày in trên bao bì", () => {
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

  it("khớp đúng một nguyên liệu chuẩn theo NFC, trim, không phân biệt hoa thường", () => {
    const ingredients = [
      { id: "ing_pork", name: "Thịt heo" },
      { id: "ing_tomato", name: "Cà chua" },
    ];
    // Chuỗi NFD có dấu tách rời vẫn khớp bản NFC
    const nfdName = "  THỊT HEO  ".normalize("NFD");
    expect(matchIngredientId(nfdName, ingredients)).toBe("ing_pork");
    expect(matchIngredientId("Thịt bò Mỹ", ingredients)).toBeNull();
  });
});
