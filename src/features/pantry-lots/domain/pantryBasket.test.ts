import { expect, it } from "vitest";
import {
  createPantryLotBatchSchema,
  pantryProducts,
  shelfLifeCategories,
} from "@trinhquocthinh/contracts";
import { parsePantryText } from "./parsePantryText";
import {
  MAX_BASKET_LINES,
  addParsedItems,
  chooseCategory,
  chooseProduct,
  getLineStatus,
  isProductSelected,
  removeLine,
  renameLine,
  toBatchItems,
  toggleProduct,
  updateLine,
  type PantryBasket,
} from "./pantryBasket";
function product(code: string) {
  const found = pantryProducts.find((item) => item.code === `prd_${code}`);
  if (!found) throw new Error(`Không có món ${code}`);
  return found;
}
function add(text: string, basket: PantryBasket = []) {
  let sequence = basket.length;
  const items = parsePantryText(text);
  return addParsedItems(basket, items, () => `line-${++sequence}`);
}
const commandId = "019b6d00-0000-7000-8000-000000000001";
it("[SPEC-013] TC-147 chọn hai món thịt và một món rau", () => {
  let basket: PantryBasket = [];
  for (const code of ["pork_belly", "chicken_thigh", "water_spinach"])
    basket = toggleProduct(basket, product(code), () => code).basket;
  expect(basket).toHaveLength(3);
  expect(MAX_BASKET_LINES).toBe(50);
  for (const line of basket) {
    expect(isProductSelected(basket, line.product!.code)).toBe(true);
    expect(getLineStatus(line)).toBe("READY");
  }
});
it("[SPEC-013] TC-148 gõ Ba rọi làm sáng ô và chạm lại bỏ dòng", () => {
  const { basket } = add("ba rọi");
  expect(isProductSelected(basket, "prd_pork_belly")).toBe(true);
  expect(
    toggleProduct(basket, product("pork_belly"), () => "new").basket,
  ).toEqual([]);
  expect(basket).toHaveLength(1);
});
it("[SPEC-013] TC-148 trùng nhãn chuẩn hóa và cùng món qua bí danh", () => {
  const { basket } = add("ba rọi");
  for (const text of ["  BA RỌI ", "thịt ba chỉ"]) {
    const result = add(text, basket);
    expect(result.basket).toEqual(basket);
    expect(result.duplicateLabels).toEqual(["Ba rọi"]);
  }
  const renamed = renameLine(basket, "line-1", "Ba chỉ nấu mai").basket;
  expect(isProductSelected(renamed, "prd_pork_belly")).toBe(false);
  expect(add("thịt ba chỉ", renamed).basket).toHaveLength(2);
});
it("[SPEC-013] TC-148 hai món giống nhau trong một câu chỉ thêm một", () => {
  const result = add("ba rọi, thịt ba chỉ");
  expect(result.basket).toHaveLength(1);
  expect(result.duplicateLabels).toEqual(["Ba rọi"]);
});
it("[SPEC-013] TC-147 giỏ 48 dòng thêm năm chỉ nhận hai", () => {
  let id = 0;
  const initial = addParsedItems(
    [],
    Array.from({ length: 48 }, (_, i) => ({
      kind: "UNKNOWN",
      label: `Món ${i}`,
    })),
    () => `id-${++id}`,
  ).basket;
  const result = add("ba rọi, đùi gà, rau muống, cà chua, khoai tây", initial);
  expect(result.basket).toHaveLength(50);
  expect(result.notAddedCount).toBe(3);
  expect(initial).toHaveLength(48);
});
it("[SPEC-013] TC-146 đồ khô được báo riêng và không tính là bị chặn", () => {
  const result = add("gạo, muối, ba rọi");
  expect(result.dryGoodsLabels).toEqual(["Gạo", "Muối"]);
  expect(result.basket).toHaveLength(1);
  expect(result.notAddedCount).toBe(0);
});
it("[SPEC-013] TC-144 chọn Thịt bò cho Bo đổi nhãn và mặc định", () => {
  const original = add("bo").basket;
  expect(getLineStatus(original[0]!)).toBe("NEEDS_PRODUCT");
  expect(original[0]!.candidates).toContainEqual(product("beef"));
  const { basket } = chooseProduct(original, "line-1", product("beef"));
  expect(basket[0]).toMatchObject({
    label: "Thịt bò",
    isLabelEdited: false,
    categoryCode: "RAW_MEAT_SEAFOOD",
    storageZone: "CHILLER",
    lotSize: "SINGLE_MEAL",
    candidates: [],
  });
  expect(getLineStatus(basket[0]!)).toBe("READY");
  expect(original[0]!.label).toBe("Bo");
});
it("[SPEC-013] TC-148 chọn gợi ý đã có thì bỏ dòng và báo trùng", () => {
  const original = add("bo, thịt bò").basket;
  const result = chooseProduct(original, "line-1", product("beef"));
  expect(result.basket).toEqual([original[1]]);
  expect(result.duplicateLabels).toEqual(["Thịt bò"]);
  expect(result.notAddedCount).toBe(0);
});
it("[SPEC-013] TC-145 Cá trắm chọn loại rồi gửi productCode null", () => {
  const original = add("cá trắm").basket;
  expect(getLineStatus(original[0]!)).toBe("NEEDS_CATEGORY");
  const basket = chooseCategory(original, "line-1", "RAW_MEAT_SEAFOOD");
  expect(getLineStatus(basket[0]!)).toBe("READY");
  expect(toBatchItems(basket)).toEqual([
    {
      label: "Cá trắm",
      productCode: null,
      categoryCode: "RAW_MEAT_SEAFOOD",
      storageZone: "CHILLER",
      lotSize: "SINGLE_MEAL",
      packageExpiryDate: null,
    },
  ]);
});
it("[SPEC-013] TC-148 đổi tên giữ nguyên món, loại và ngăn", () => {
  const original = add("đùi gà, cà chua").basket;
  const result = renameLine(original, "line-1", "  Gà nấu mai  ");
  expect(result.error).toBeNull();
  expect(result.basket[0]).toEqual({
    ...original[0],
    label: "Gà nấu mai",
    isLabelEdited: true,
  });
  expect(original[0]!.label).toBe("Đùi gà");
  expect(result.basket[1]).toBe(original[1]);
});
it("[SPEC-013] TC-148 tên rỗng hoặc trùng không được lưu", () => {
  const original = add("đùi gà, cà chua").basket;
  expect(renameLine(original, "line-1", " \n ")).toEqual({
    basket: original,
    error: "EMPTY",
  });
  expect(
    renameLine(original, "line-1", " CÀ   CHUA ".normalize("NFD")),
  ).toEqual({ basket: original, error: "DUPLICATE" });
  expect(
    renameLine(original, "line-1", "ĐÙI GÀ").basket[0]!.isLabelEdited,
  ).toBe(false);
});
it("[SPEC-013] TC-148 nhãn giống vẫn trùng dù dòng cũ đã đổi tên", () => {
  const basket = renameLine(add("ba rọi").basket, "line-1", "CÀ   CHUA").basket;
  expect(add("cà chua", basket).duplicateLabels).toEqual(["CÀ   CHUA"]);
});
it("[SPEC-013] TC-147 đổi Khoai tây sang Rau lá đặt lại ngăn/cỡ, giữ món", () => {
  const original = updateLine(add("khoai tây").basket, "line-1", {
    storageZone: "FREEZER",
    lotSize: "MULTI_MEAL",
  });
  const basket = chooseCategory(original, "line-1", "LEAFY_VEG_TOFU");
  expect(basket[0]).toMatchObject({
    storageZone: "CHILLER",
    lotSize: "SINGLE_MEAL",
  });
  expect(toBatchItems(basket)[0]!.productCode).toBe("prd_potato");
  expect(original[0]!.storageZone).toBe("FREEZER");
});
it("[SPEC-013] TC-147 mọi loại đều dùng mặc định từ contracts", () => {
  for (const category of shelfLifeCategories) {
    const basket = chooseCategory(
      add("cá trắm").basket,
      "line-1",
      category.categoryCode,
    );
    expect(basket[0]).toMatchObject({
      storageZone: category.defaultZone,
      lotSize: category.defaultSize,
    });
  }
});
it("[SPEC-013] TC-147 cập nhật ngày/ngăn/cỡ thuần và xuất đúng schema", () => {
  const original = add("đùi gà").basket;
  const basket = updateLine(original, "line-1", {
    storageZone: "FREEZER",
    lotSize: "MULTI_MEAL",
    packageExpiryDate: "2027-01-05",
  });
  const items = toBatchItems(basket);
  expect(
    createPantryLotBatchSchema.safeParse({ clientCommandId: commandId, items })
      .success,
  ).toBe(true);
  expect(items[0]).toMatchObject({
    storageZone: "FREEZER",
    lotSize: "MULTI_MEAL",
    packageExpiryDate: "2027-01-05",
  });
  expect(items[0]).not.toHaveProperty("ingredientId");
  expect(items[0]).not.toHaveProperty("reviewDate");
  expect(original[0]!.packageExpiryDate).toBeNull();
  expect(removeLine(basket, "line-1")).toEqual([]);
  expect(basket).toHaveLength(1);
});
it("[SPEC-013] TC-147 chưa READY thì báo rõ dòng, kể cả thiếu ngăn/cỡ", () => {
  for (const text of ["bo", "cá trắm"]) {
    expect(() => toBatchItems(add(text).basket)).toThrow(/line-1.*READY/u);
  }
  const ready = add("đùi gà").basket;
  for (const patch of [{ storageZone: null }, { lotSize: null }]) {
    const basket = updateLine(ready, "line-1", patch);
    expect(getLineStatus(basket[0]!)).not.toBe("READY");
    expect(() => toBatchItems(basket)).toThrow(/line-1.*READY/u);
  }
});
it("[SPEC-013] TC-147 giỏ rỗng và ngày không hợp lệ không xuất batch sai", () => {
  expect(() => toBatchItems([])).toThrow();
  const invalid = updateLine(add("đùi gà").basket, "line-1", {
    packageExpiryDate: "2027-02-30",
  });
  expect(() => toBatchItems(invalid)).toThrow();
});
it("[SPEC-013] TC-148 tên giới hạn 120 ký tự khi thêm và đổi tên", () => {
  const label = "á".repeat(121);
  const basket = addParsedItems(
    [],
    [{ kind: "UNKNOWN", label }],
    () => "long",
  ).basket;
  expect(basket[0]!.label).toHaveLength(120);
  expect(
    renameLine(add("đùi gà").basket, "line-1", label).basket[0]!.label,
  ).toHaveLength(120);
});
it("[SPEC-013] TC-147 không tìm thấy id thì giữ nguyên giỏ", () => {
  const basket = add("ba rọi").basket;
  expect(chooseProduct(basket, "missing", product("beef")).basket).toEqual(
    basket,
  );
  expect(chooseCategory(basket, "missing", "LEAFY_VEG_TOFU")).toEqual(basket);
  expect(renameLine(basket, "missing", "Bò")).toEqual({ basket, error: null });
  expect(updateLine(basket, "missing", { lotSize: "MULTI_MEAL" })).toEqual(
    basket,
  );
  expect(removeLine(basket, "missing")).toEqual(basket);
});
