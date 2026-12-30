import {
  createPantryLotBatchSchema,
  normalizePantryName,
  shelfLifeCategories,
  type CreatePantryLotBatchInput,
  type LotSize,
  type PantryProduct,
  type ShelfLifeCategoryCode,
  type StorageZone,
} from "@trinhquocthinh/contracts";
import type { ParsedPantryItem } from "./parsePantryText";

export interface PantryBasketLine {
  id: string;
  label: string;
  isLabelEdited: boolean;
  product: PantryProduct | null;
  candidates: readonly PantryProduct[];
  categoryCode: ShelfLifeCategoryCode | null;
  storageZone: StorageZone | null;
  lotSize: LotSize | null;
  packageExpiryDate: string | null;
}
export type PantryBasket = readonly PantryBasketLine[];
export type LineStatus = "READY" | "NEEDS_PRODUCT" | "NEEDS_CATEGORY";
export interface AddResult {
  basket: PantryBasket;
  duplicateLabels: string[];
  dryGoodsLabels: string[];
  notAddedCount: number;
}
export const MAX_BASKET_LINES = 50;
const cleanLabel = (label: string) =>
  label.normalize("NFC").trim().slice(0, 120);

function categoryDefaults(categoryCode: ShelfLifeCategoryCode) {
  const category = shelfLifeCategories.find(
    (c) => c.categoryCode === categoryCode,
  );
  return {
    categoryCode,
    storageZone: category?.defaultZone ?? "CHILLER",
    lotSize: category?.defaultSize ?? "SINGLE_MEAL",
  };
}
function result(basket: PantryBasket): AddResult {
  return { basket, duplicateLabels: [], dryGoodsLabels: [], notAddedCount: 0 };
}
function duplicate(
  basket: PantryBasket,
  label: string,
  product: PantryProduct | null,
) {
  return basket.find(
    (line) =>
      normalizePantryName(line.label) === normalizePantryName(label) ||
      (product !== null &&
        !line.isLabelEdited &&
        line.product?.code === product.code),
  );
}
function parsedLine(item: ParsedPantryItem, id: string): PantryBasketLine {
  const product = item.kind === "MATCHED" ? item.product : null;
  return {
    id,
    label: cleanLabel(item.label),
    isLabelEdited: false,
    product,
    candidates: item.kind === "AMBIGUOUS" ? [...item.candidates] : [],
    categoryCode: null,
    storageZone: null,
    lotSize: null,
    packageExpiryDate: null,
    ...(product && {
      ...categoryDefaults(product.categoryCode),
      storageZone: product.storageZone,
    }),
  };
}

export function addParsedItems(
  basket: PantryBasket,
  items: ParsedPantryItem[],
  createId: () => string,
): AddResult {
  const added = [...basket];
  const output = result(added);
  for (const item of items) {
    if (item.kind === "DRY_GOODS") {
      output.dryGoodsLabels.push(item.label);
      continue;
    }
    const line = parsedLine(item, "");
    const existing = duplicate(added, line.label, line.product);
    if (existing) output.duplicateLabels.push(existing.label);
    else if (added.length >= MAX_BASKET_LINES || !line.label)
      output.notAddedCount++;
    else added.push({ ...line, id: createId() });
  }
  return output;
}
export function isProductSelected(basket: PantryBasket, code: string): boolean {
  return basket.some(
    (line) => line.product?.code === code && !line.isLabelEdited,
  );
}
export function toggleProduct(
  basket: PantryBasket,
  product: PantryProduct,
  createId: () => string,
): AddResult {
  const selected = basket.find(
    (line) => line.product?.code === product.code && !line.isLabelEdited,
  );
  return selected
    ? result(removeLine(basket, selected.id))
    : addParsedItems(
        basket,
        [{ kind: "MATCHED", label: product.name, product }],
        createId,
      );
}
export function chooseProduct(
  basket: PantryBasket,
  lineId: string,
  product: PantryProduct,
): AddResult {
  const line = basket.find((item) => item.id === lineId);
  if (!line) return result(basket);
  const remaining = removeLine(basket, lineId);
  const existing = duplicate(remaining, cleanLabel(product.name), product);
  if (existing)
    return { ...result(remaining), duplicateLabels: [existing.label] };
  const selected = parsedLine(
    { kind: "MATCHED", label: product.name, product },
    lineId,
  );
  return result(
    basket.map((item) =>
      item.id === lineId
        ? { ...selected, packageExpiryDate: line.packageExpiryDate }
        : item,
    ),
  );
}
export function chooseCategory(
  basket: PantryBasket,
  lineId: string,
  code: ShelfLifeCategoryCode,
): PantryBasket {
  return basket.map((line) =>
    line.id === lineId ? { ...line, ...categoryDefaults(code) } : line,
  );
}
export function renameLine(
  basket: PantryBasket,
  lineId: string,
  label: string,
): { basket: PantryBasket; error: "EMPTY" | "DUPLICATE" | null } {
  const line = basket.find((item) => item.id === lineId);
  if (!line) return { basket, error: null };
  const cleaned = cleanLabel(label);
  if (!cleaned) return { basket, error: "EMPTY" };
  if (
    basket.some(
      (item) =>
        item.id !== lineId &&
        normalizePantryName(item.label) === normalizePantryName(cleaned),
    )
  )
    return { basket, error: "DUPLICATE" };
  const isLabelEdited =
    line.isLabelEdited ||
    normalizePantryName(line.label) !== normalizePantryName(cleaned);
  return {
    basket: basket.map((item) =>
      item.id === lineId ? { ...item, label: cleaned, isLabelEdited } : item,
    ),
    error: null,
  };
}
export function updateLine(
  basket: PantryBasket,
  lineId: string,
  patch: Partial<
    Pick<PantryBasketLine, "storageZone" | "lotSize" | "packageExpiryDate">
  >,
): PantryBasket {
  return basket.map((line) =>
    line.id === lineId ? { ...line, ...patch } : line,
  );
}
export function removeLine(basket: PantryBasket, lineId: string): PantryBasket {
  return basket.filter((line) => line.id !== lineId);
}
export function getLineStatus(line: PantryBasketLine): LineStatus {
  // Tự chọn loại nghĩa là không lấy món nào trong các gợi ý.
  if (!line.product && !line.categoryCode && line.candidates.length)
    return "NEEDS_PRODUCT";
  if (!line.categoryCode || !line.storageZone || !line.lotSize)
    return "NEEDS_CATEGORY";
  return "READY";
}
export function toBatchItems(
  basket: PantryBasket,
): CreatePantryLotBatchInput["items"] {
  const items = basket.map((line) => {
    const { categoryCode, storageZone, lotSize } = line;
    if (
      getLineStatus(line) !== "READY" ||
      !categoryCode ||
      !storageZone ||
      !lotSize
    )
      throw new Error(
        `Dòng ${line.id} chưa READY, vui lòng chọn đủ món, loại, ngăn và lượng nguyên liệu.`,
      );
    return {
      label: line.label,
      productCode: line.product?.code ?? null,
      categoryCode,
      storageZone,
      lotSize,
      packageExpiryDate: line.packageExpiryDate || null,
    };
  });
  return createPantryLotBatchSchema.shape.items.parse(items);
}
