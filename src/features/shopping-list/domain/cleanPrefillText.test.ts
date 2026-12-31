import { describe, expect, it } from "vitest";
import { cleanPrefillText } from "./cleanPrefillText";
import { SHOPPING_AISLE_LABELS, SHOPPING_AISLE_ORDER } from "./shoppingAisles";

describe("cleanPrefillText", () => {
  it("[TC-085] làm sạch chuỗi từ query prefillText thành 1 dòng chữ thuần và bỏ tham số khác", () => {
    const params = new URLSearchParams(
      "?prefillText=H%E1%BA%A1t%0Ac%C3%A1%20%20h%E1%BB%93i&foo=bar",
    );
    expect(cleanPrefillText(params.get("prefillText") ?? "")).toBe(
      "Hạt cá hồi",
    );
  });

  it("chuẩn hóa NFC và loại bỏ ký tự điều khiển, ký tự ẩn", () => {
    const nfd =
      "Ha\u0323t\u200B\uFEFF\u0007\r\n\tca\u0301\u202E  ho\u0302\u0300i";
    expect(cleanPrefillText(nfd)).toBe("Hạt cá hồi");
  });

  it("cắt chuỗi 250 ký tự xuống tối đa 200 ký tự", () => {
    const longText = "a".repeat(250);
    const cleaned = cleanPrefillText(longText);
    expect(cleaned.length).toBe(200);
    expect(cleaned).toBe("a".repeat(200));
  });

  it("không cắt đôi surrogate pair tại ranh giới 200 code unit", () => {
    // 199 ký tự ASCII + 1 emoji (2 code unit) = 201 code unit
    const text = `${"a".repeat(199)}🍎`;
    const cleaned = cleanPrefillText(text);
    expect(cleaned.length).toBe(199);
    expect(cleaned).toBe("a".repeat(199));
  });

  it("giữ nguyên văn bản thuần với chuỗi chứa thẻ HTML mà không diễn giải", () => {
    const xss = "<img src=x onerror=alert(1)>";
    expect(cleanPrefillText(xss)).toBe(xss);
  });

  it("trả chuỗi rỗng khi đầu vào chỉ gồm khoảng trắng hoặc ký tự ẩn", () => {
    expect(cleanPrefillText("  \n\t\u200B\uFEFF  ")).toBe("");
  });
});

describe("shoppingAisles", () => {
  it("khai báo đủ 5 khu quầy theo thứ tự và nhãn tiếng Việt chuẩn", () => {
    expect(SHOPPING_AISLE_ORDER).toEqual([
      "MEAT_SEAFOOD",
      "VEG_HERB",
      "CHILLED_EGG_TOFU",
      "DRY_SEASONING",
      "OTHER",
    ]);
    expect(SHOPPING_AISLE_LABELS).toEqual({
      MEAT_SEAFOOD: "Thịt, cá & hải sản",
      VEG_HERB: "Rau, củ & rau thơm",
      CHILLED_EGG_TOFU: "Trứng, đậu phụ & đồ mát",
      DRY_SEASONING: "Đồ khô & gia vị",
      OTHER: "Mục khác",
    });
  });
});
