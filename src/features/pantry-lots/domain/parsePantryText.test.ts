import { expect, it } from "vitest";
import { parsePantryText } from "./parsePantryText";
function summarize(text: string) {
  return parsePantryText(text).map((item) => {
    if (item.kind === "MATCHED")
      return [item.kind, item.label, item.product.code];
    if (item.kind === "AMBIGUOUS")
      return [item.kind, item.label, item.candidates.map((p) => p.name)];
    return [item.kind, item.label];
  });
}
const shoppingList = [
  ["MATCHED", "Ba rọi", "prd_pork_belly"],
  ["MATCHED", "Đùi gà", "prd_chicken_thigh"],
  ["MATCHED", "Rau muống", "prd_water_spinach"],
];
it.each(["nửa ký ba rọi, đùi gà, bó rau muống", "ba rọi đùi gà rau muống"])(
  "[SPEC-013] TC-141–142 danh sách: %s",
  (text) => {
    expect(summarize(text)).toEqual(shoppingList);
  },
);
it("[SPEC-013] TC-141 đơn vị liền số và từ nối", () => {
  expect(summarize("2 vỉ trứng gà với 1kg khoai tây")).toEqual([
    ["MATCHED", "Trứng gà", "prd_egg"],
    ["MATCHED", "Khoai tây", "prd_potato"],
  ]);
});
it("[SPEC-013] TC-143 tên dài và số nằm ngoài tên", () => {
  expect(summarize("nấm đùi gà, ba con cá")).toEqual([
    ["MATCHED", "Nấm đùi gà", "prd_king_oyster"],
    ["MATCHED", "Cá", "prd_fish"],
  ]);
});
it("[SPEC-013] TC-144 tên quá chung", () => {
  expect(summarize("thịt, bạc hà")).toEqual([
    ["AMBIGUOUS", "Thịt", ["Thịt heo", "Thịt bò", "Thịt gà"]],
    ["AMBIGUOUS", "Bạc hà", ["Dọc mùng", "Húng lủi"]],
  ]);
});
it("[SPEC-013] TC-145 tên món chưa biết", () => {
  expect(summarize("cháo gà, gà rán, cá trắm")).toEqual([
    ["UNKNOWN", "Cháo gà"],
    ["UNKNOWN", "Gà rán"],
    ["UNKNOWN", "Cá trắm"],
  ]);
});
it.each(["", "   ", ", ;", "2 kg"])(
  "[SPEC-013] TC-141 bỏ đoạn rỗng %j",
  (text) => {
    expect(parsePantryText(text)).toEqual([]);
  },
);
it("[SPEC-013] TC-143 4.1.1 chuẩn hóa NFC, chữ hoa và khoảng trắng", () => {
  expect(summarize("  ĐÙI   GÀ  ".normalize("NFD"))).toEqual([
    ["MATCHED", "Đùi gà", "prd_chicken_thigh"],
  ]);
});
it.each([",", ";", "+", "\n", "và", "với", "rồi", "thêm"])(
  "[SPEC-013] TC-142 4.1.2 cắt tại %j",
  (separator) => {
    expect(summarize(`đùi gà ${separator} cà chua`)).toEqual([
      ["MATCHED", "Đùi gà", "prd_chicken_thigh"],
      ["MATCHED", "Cà chua", "prd_tomato"],
    ]);
  },
);
it.each(["gàx", "xgà", "cà chuafoo", "vàng"])(
  "[SPEC-013] TC-143 4.1.3 chỉ khớp từ nguyên vẹn %s",
  (text) => {
    expect(summarize(text)).toEqual([
      ["UNKNOWN", text[0]!.toUpperCase() + text.slice(1)],
    ]);
  },
);
it("[SPEC-013] TC-143 4.1.3 xét dài nhất chung món, đồ khô và tên chung", () => {
  expect(
    summarize(
      "nước mắm cá cơm cải thảo bạc hà nấu canh chả mực khoai tây chiên",
    ),
  ).toEqual([
    ["DRY_GOODS", "Nước mắm cá cơm"],
    ["MATCHED", "Cải thảo", "prd_napa"],
    ["MATCHED", "Bạc hà nấu canh", "prd_taro_stem"],
    ["MATCHED", "Chả mực", "prd_fish_cake"],
    ["MATCHED", "Khoai tây chiên", "prd_frozen_fries"],
  ]);
});
const quantities =
  "một hai ba bốn năm sáu bảy tám chín mười nửa rưỡi chục 12 1.5".split(" ");
const units =
  "kg|ký|ký rưỡi|lạng|gram|bó|mớ|con|quả|trái|củ|miếng|khay|hộp|bịch|gói|vỉ|chai|lít".split(
    "|",
  );
const descriptions =
  "tươi|ngon|sạch|non|già|to|nhỏ|ta|công nghiệp|khuyến mãi|giảm giá|phi lê|rút xương|làm sẵn".split(
    "|",
  );
it.each([...quantities, ...units, ...descriptions])(
  "[SPEC-013] TC-141 4.1.4 bỏ số, đơn vị và mô tả %s",
  (word) => {
    expect(summarize(`${word} cà chua ${word}`)).toEqual([
      ["MATCHED", "Cà chua", "prd_tomato"],
    ]);
    expect(parsePantryText(word)).toEqual([]);
  },
);
it.each(["khô", "sấy", "rán", "chiên", "nướng", "luộc", "kho"])(
  "[SPEC-013] TC-145 4.1.4 chế biến ngay sau món %s",
  (word) => {
    expect(summarize(`đùi gà ${word}`)).toEqual([
      ["UNKNOWN", `Đùi gà ${word}`],
    ]);
  },
);
it.each(
  "cá|gà|bò|heo|lợn|vịt|tôm|mực|cua|nấm|trứng|sữa|chả|giò|thịt|thăn|cải|đậu|bí|khoai|dưa|hành|bạc hà".split(
    "|",
  ),
)("[SPEC-013] TC-145 4.1.4 chữ lạ sau tên chung %s", (word) => {
  expect(summarize(`${word} lạ cà chua`)).toEqual([
    ["UNKNOWN", word[0]!.toUpperCase() + word.slice(1) + " lạ"],
    ["MATCHED", "Cà chua", "prd_tomato"],
  ]);
});
it("[SPEC-013] TC-145 4.1.4 chữ lạ trước món dính vào món", () => {
  expect(summarize("cháo đùi gà cà chua sốt đùi gà")).toEqual([
    ["UNKNOWN", "Cháo đùi gà"],
    ["MATCHED", "Cà chua", "prd_tomato"],
    ["UNKNOWN", "Sốt đùi gà"],
  ]);
});
it("[SPEC-013] TC-145 4.1.4 ưu tiên hậu tố tên chung khi ở giữa hai món", () => {
  expect(summarize("cá trắm đùi gà")).toEqual([
    ["UNKNOWN", "Cá trắm"],
    ["MATCHED", "Đùi gà", "prd_chicken_thigh"],
  ]);
});
it("[SPEC-013] TC-145 4.1.4 chữ lạ cuối đoạn thành dòng riêng", () => {
  expect(summarize("cà chua abc xyz")).toEqual([
    ["MATCHED", "Cà chua", "prd_tomato"],
    ["UNKNOWN", "Abc xyz"],
  ]);
});
it("[SPEC-013] TC-145 bỏ số và mô tả khỏi cụm chưa biết", () => {
  expect(summarize("2 hộp cháo ngon gà rán")).toEqual([
    ["UNKNOWN", "Cháo gà rán"],
  ]);
});
it("[SPEC-013] TC-144 4.2 bỏ dấu, đổi đ thành d, kể cả từ nối và đơn vị", () => {
  expect(summarize("nua ky dui ga voi dau phu")).toEqual([
    ["MATCHED", "Dui ga", "prd_chicken_thigh"],
    ["MATCHED", "Dau phu", "prd_tofu"],
  ]);
});
it("[SPEC-013] TC-144 4.2 sinh va chạm từ danh mục và giữ đúng tên có dấu", () => {
  expect(summarize("bò, bơ, bo")).toEqual([
    ["MATCHED", "Bò", "prd_beef"],
    ["MATCHED", "Bơ", "prd_avocado"],
    ["AMBIGUOUS", "Bo", ["Thịt bò", "Bơ"]],
  ]);
});
it("[SPEC-013] TC-144 4.2 đoạn có dấu chỉ tra bảng có dấu", () => {
  expect(summarize("thit bo và cà chua thit bo")).toEqual([
    ["MATCHED", "Thit bo", "prd_beef"],
    ["MATCHED", "Cà chua", "prd_tomato"],
    ["UNKNOWN", "Thit bo"],
  ]);
});
it.each([
  ["thăn", ["Thăn heo", "Thăn bò"]],
  ["cải", ["Cải xanh", "Cải ngọt", "Cải thìa", "Cải thảo"]],
  ["đậu", ["Đậu phụ", "Đậu que", "Đậu bắp"]],
  ["bí", ["Bí đỏ", "Bí xanh"]],
  ["khoai", ["Khoai tây", "Khoai lang", "Khoai mỡ"]],
  ["dưa", ["Dưa leo", "Dưa hấu"]],
  ["hành", ["Hành lá", "Hành tím", "Hành tây"]],
])("[SPEC-013] TC-144 4.3 gợi ý %s", (word, candidates) => {
  expect(summarize(word as string)).toEqual([
    [
      "AMBIGUOUS",
      (word as string)[0]!.toUpperCase() + (word as string).slice(1),
      candidates,
    ],
  ]);
});
it.each(
  "gạo|nước mắm|nước mắm cá cơm|muối|đường|tiêu|bột ngọt|hạt nêm|dầu ăn|nước tương|xì dầu|giấm|mật ong|me|mắm ruốc|mắm tép|hoa hồi|mộc nhĩ|miến|mì gói|mì tôm|bún khô|cá hộp|bia|nước ngọt".split(
    "|",
  ),
)("[SPEC-013] TC-146 4.4 nhận đồ khô %s", (text) => {
  expect(summarize(text)).toEqual([
    ["DRY_GOODS", text[0]!.toUpperCase() + text.slice(1)],
  ]);
});
const regressions: [string, string][] = [
  ["nua ky ba roi", "prd_pork_belly"],
  ["ba roi", "prd_pork_belly"],
  ["thit bo roi ca chua", "prd_beef,prd_tomato"],
  ["thit bo va ca chua", "prd_beef,prd_tomato"],
  ["thit bo voi ca chua", "prd_beef,prd_tomato"],
  ["thit bo them ca chua", "prd_beef,prd_tomato"],
  ["xyz rồi cà chua", "?Xyz,prd_tomato"],
  ["xyz roi ca chua", "?Xyz,prd_tomato"],
  ["thịt bò roi cà chua", "prd_beef,?Roi cà chua"],
  ["500g thịt bò", "prd_beef"],
  ["hai cân thịt bò", "prd_beef"],
  ["2 cân cá", "prd_fish"],
  ["mua thịt bò", "prd_beef"],
  ["can tay", "prd_celery"],
  ["thịt bò.", "prd_beef"],
  ["- ba rọi\n- rau muống", "prd_pork_belly,prd_water_spinach"],
  ["• ba rọi", "prd_pork_belly"],
  ["1. đùi gà\n2. cá hồi", "prd_chicken_thigh,prd_salmon"],
  ["thịt bò (500g)", "prd_beef"],
  ["1) cá hồi", "prd_salmon"],
  ["ba rọi & cà chua", "prd_pork_belly,prd_tomato"],
  ["ba rọi/cà chua", "prd_pork_belly,prd_tomato"],
  ["1/2 kg gà", "prd_chicken"],
  ["!!!", ""],
  ["🥕🍗", ""],
  ["muoi qua trung ga", "prd_egg"],
  ["nam con ca", "prd_fish"],
  ["muoi", "-Muoi"],
  ["nam", "?Nam"],
  ["2 bo rau muong", "?Bo,prd_water_spinach"],
];
it.each(regressions)("[SPEC-013] hồi quy reviewer: %s", (text, expected) => {
  expect(
    parsePantryText(text)
      .map((item) => {
        if (item.kind === "MATCHED") return item.product.code;
        return (item.kind === "DRY_GOODS" ? "-" : "?") + item.label;
      })
      .join(","),
  ).toBe(expected);
});
it.each("g|gr|gam|cân|kí|ki lô|kilo|túi|lốc".split("|"))(
  "[SPEC-013] đơn vị bổ sung %s",
  (unit) => {
    expect(summarize(`2 ${unit} thịt bò`)).toEqual([
      ["MATCHED", "Thịt bò", "prd_beef"],
    ]);
  },
);
it("[SPEC-013] bo vẫn cần chọn món dù đứng sau số", () => {
  const [first] = summarize("2 bo rau muong");
  expect(first).toEqual(["AMBIGUOUS", "Bo", ["Thịt bò", "Bơ"]]);
});
