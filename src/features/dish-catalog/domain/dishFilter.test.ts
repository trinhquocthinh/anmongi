import { describe, expect, it } from "vitest";
import { makeCatalogDish } from "../../../../test/dishCatalogTestHelpers";
import { filterDishes } from "./dishFilter";

describe("dishFilter (tìm kiếm không dấu và lọc chip)", () => {
  const dishes = [
    makeCatalogDish({
      id: "dish_seed_ca_kho",
      name: "Cá kho tộ",
      role: "MAIN",
      isFavorite: true,
    }),
    makeCatalogDish({
      id: "dish_seed_dau_phu",
      name: "Đậu phụ sốt cà",
      role: "MAIN",
      isFavorite: false,
    }),
    makeCatalogDish({
      id: "dish_seed_canh_bi",
      name: "Canh bí đỏ",
      role: "SIDE_SOUP_VEG",
      isFavorite: true,
    }),
  ];

  it("tìm chuỗi con NFC, trim, không phân biệt hoa thường và bỏ dấu tiếng Việt kể cả đ/Đ", () => {
    expect(
      filterDishes(dishes, "  Cá kho  ".normalize("NFD"), "ALL").map(
        (d) => d.id,
      ),
    ).toEqual(["dish_seed_ca_kho"]);
    expect(filterDishes(dishes, "ca kho", "ALL").map((d) => d.id)).toEqual([
      "dish_seed_ca_kho",
    ]);
    expect(filterDishes(dishes, "dau", "ALL").map((d) => d.id)).toEqual([
      "dish_seed_dau_phu",
    ]);
    expect(filterDishes(dishes, "ĐẬU", "ALL").map((d) => d.id)).toEqual([
      "dish_seed_dau_phu",
    ]);
  });

  it("lọc theo từng chip và kết hợp với ô tìm", () => {
    expect(filterDishes(dishes, "", "MAIN").map((d) => d.id)).toEqual([
      "dish_seed_ca_kho",
      "dish_seed_dau_phu",
    ]);
    expect(filterDishes(dishes, "", "SIDE_SOUP_VEG").map((d) => d.id)).toEqual([
      "dish_seed_canh_bi",
    ]);
    expect(filterDishes(dishes, "", "FAVORITE").map((d) => d.id)).toEqual([
      "dish_seed_ca_kho",
      "dish_seed_canh_bi",
    ]);
    expect(filterDishes(dishes, "canh", "FAVORITE").map((d) => d.id)).toEqual([
      "dish_seed_canh_bi",
    ]);
  });
});
