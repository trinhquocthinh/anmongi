import { expect, it } from "vitest";
import { pantryProducts } from "@trinhquocthinh/contracts";
import { addParsedItems, toggleProduct } from "./pantryBasket";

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
