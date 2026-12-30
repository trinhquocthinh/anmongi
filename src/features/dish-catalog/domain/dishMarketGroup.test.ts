import { describe, expect, it } from "vitest";
import { makeCatalogDish } from "../../../../test/dishCatalogTestHelpers";
import {
  buildIngredientNameMap,
  matchesMarketGroup,
  resolveIngredientEntries,
} from "./dishMarketGroup";

describe("dishMarketGroup (lọc nhóm chợ có dấu theo trọn từ và icon nguyên liệu)", () => {
  const ingredientNames = buildIngredientNameMap([
    { id: "ing_tomato", name: "Cà chua" },
    { id: "ing_carrot", name: "Cà rốt" },
    { id: "ing_ca_loc", name: "Cá lóc" },
    { id: "ing_ca_nfd", name: "Cá lóc".normalize("NFD") },
    { id: "ing_tom_su", name: "Tôm sú" },
    { id: "ing_pork_belly", name: "Thịt ba chỉ" },
    { id: "ing_dau_bap", name: "Đậu bắp" },
    { id: "ing_dau_hu", name: "Đậu hũ" },
    { id: "ing_egg", name: "Trứng" },
  ]);

  it("không xếp món có Cà chua hoặc Cà rốt vào nhóm Cá và gắn icon rau củ 🥬", () => {
    const tomatoDish = makeCatalogDish({
      id: "dish_ca_chua",
      name: "Trứng xào cà chua",
      mainIngredientIds: ["ing_tomato"],
    });
    const carrotDish = makeCatalogDish({
      id: "dish_ca_rot",
      name: "Canh cà rốt",
      mainIngredientIds: ["ing_carrot"],
    });

    expect(matchesMarketGroup(tomatoDish, "FISH", ingredientNames)).toBe(false);
    expect(matchesMarketGroup(carrotDish, "FISH", ingredientNames)).toBe(false);
    expect(matchesMarketGroup(tomatoDish, "VEG", ingredientNames)).toBe(true);
    expect(matchesMarketGroup(carrotDish, "VEG", ingredientNames)).toBe(true);

    const entries = resolveIngredientEntries(
      ["ing_tomato", "ing_carrot"],
      ingredientNames,
    );
    expect(entries.map((e) => e.icon)).toEqual(["🥬", "🥬"]);
  });

  it("xếp Cá lóc dạng NFC và NFD vào nhóm Cá với icon 🐟", () => {
    const nfcDish = makeCatalogDish({
      id: "dish_ca_nfc",
      name: "Cá lóc kho tộ",
      mainIngredientIds: ["ing_ca_loc"],
    });
    const nfdDish = makeCatalogDish({
      id: "dish_ca_nfd",
      name: "Cá lóc hấp bầu".normalize("NFD"),
      mainIngredientIds: ["ing_ca_nfd"],
    });

    expect(matchesMarketGroup(nfcDish, "FISH", ingredientNames)).toBe(true);
    expect(matchesMarketGroup(nfdDish, "FISH", ingredientNames)).toBe(true);

    const entries = resolveIngredientEntries(
      ["ing_ca_loc", "ing_ca_nfd"],
      ingredientNames,
    );
    expect(entries.map((e) => e.icon)).toEqual(["🐟", "🐟"]);
  });

  it("xếp Tôm vào nhóm Cá và Thịt ba chỉ (ing_pork_belly) vào nhóm Heo", () => {
    const shrimpDish = makeCatalogDish({
      id: "dish_tom",
      name: "Tôm rim",
      mainIngredientIds: ["ing_tom_su"],
    });
    const porkDish = makeCatalogDish({
      id: "dish_ba_chi",
      name: "Thịt ba chỉ luộc",
      mainIngredientIds: ["ing_pork_belly"],
    });

    expect(matchesMarketGroup(shrimpDish, "FISH", ingredientNames)).toBe(true);
    expect(matchesMarketGroup(porkDish, "PORK", ingredientNames)).toBe(true);
  });

  it("không gắn icon đậu hũ 🧈 cho Đậu bắp nhưng vẫn gắn đúng cho Đậu hũ và Trứng", () => {
    const entries = resolveIngredientEntries(
      ["ing_dau_bap", "ing_dau_hu", "ing_egg"],
      ingredientNames,
    );
    expect(entries[0]?.icon).not.toBe("🧈");
    expect(entries[1]?.icon).toBe("🧈");
    expect(entries[2]?.icon).toBe("🥚");
  });
});
