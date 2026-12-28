import { expect, it } from "vitest";
import { pantryProducts } from "@trinhquocthinh/contracts";
import {
  addParsedItems,
  chooseCategory,
  getLineStatus,
  renameLine,
  toBatchItems,
  toggleProduct,
} from "./pantryBasket";
import { parsePantryText } from "./parsePantryText";

it("[SPEC-013] TC-147 mỗi món vào đúng ngăn thường cất của nó, không theo ngăn của loại", () => {
  for (const product of pantryProducts) {
    const typed = addParsedItems(
      [],
      [{ kind: "MATCHED", label: product.name, product }],
      () => "line",
    ).basket[0];
    const picked = toggleProduct([], product, () => "line").basket[0];
    expect(typed?.storageZone, product.name).toBe(product.storageZone);
    expect(picked?.storageZone, product.name).toBe(product.storageZone);
  }
});

it("[SPEC-013] TC-144 dòng nhiều nghĩa cất được khi người dùng tự đặt tên và chọn loại", () => {
  const added = addParsedItems([], parsePantryText("bo"), () => "a").basket;
  expect(getLineStatus(added[0]!)).toBe("NEEDS_PRODUCT");
  const renamed = renameLine(added, "a", "Bơ lạt").basket;
  const chosen = chooseCategory(renamed, "a", "EGGS_DAIRY_CHILLED");
  expect(getLineStatus(chosen[0]!)).toBe("READY");
  expect(toBatchItems(chosen)[0]).toMatchObject({
    label: "Bơ lạt",
    productCode: null,
    categoryCode: "EGGS_DAIRY_CHILLED",
  });
});
