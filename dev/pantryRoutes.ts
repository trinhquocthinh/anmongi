import { randomUUID } from "node:crypto";
import * as c from "@trinhquocthinh/contracts";
import { MockError, parse } from "./errors";
import { hcmDate, openLots, type MockState } from "./state";

export function createLot(state: MockState, body: unknown) {
  const input = parse(c.createPantryLotSchema, body);
  const category = c.shelfLifeCategories.find(
    (item) => item.categoryCode === input.categoryCode,
  );
  if (!category) throw new MockError("ERR_INVALID_SHELF_LIFE_CATEGORY");
  const zone = c.storageZoneSchema.safeParse(
    input.storageZone ?? category.defaultZone,
  );
  if (!zone.success) throw new MockError("ERR_INVALID_STORAGE_ZONE");
  if (!input.label.trim() || input.label.trim().length > 120)
    throw new MockError("ERR_VALIDATION");
  const reviewDate =
    input.packageExpiryDate ??
    hcmDate(c.defaultShelfLifeDays(category.categoryCode, zone.data) ?? 2);
  const lot = c.pantryLotDtoSchema.parse({
    id: randomUUID(),
    ingredientId: input.ingredientId ?? null,
    label: input.label.trim(),
    categoryCode: category.categoryCode,
    storageZone: zone.data,
    lotSize: input.lotSize ?? category.defaultSize,
    freezerGeneration: zone.data === "FREEZER" ? 1 : 0,
    originDate: hcmDate(),
    reviewDate,
    packageExpiryDate: input.packageExpiryDate ?? null,
    derivedStatus: reviewDate <= hcmDate() ? "USE_SOON" : "STORED",
    sourceSupplyNeedId: null,
    createdAt: new Date().toISOString(),
  });
  state.lots.push(lot);
  return lot;
}

export function pantryList(state: MockState, url: URL) {
  const query = parse(
    c.pantryLotListQuerySchema,
    Object.fromEntries(url.searchParams),
  );
  if (
    query.storageZone &&
    !c.storageZoneSchema.safeParse(query.storageZone).success
  )
    throw new MockError("ERR_INVALID_STORAGE_ZONE");
  const lots = query.includeClosed ? state.lots : openLots(state);
  return c.pantryLotListResponseSchema.parse({
    lots: lots.filter(
      (lot) => !query.storageZone || lot.storageZone === query.storageZone,
    ),
  });
}

export function getUseSoon(state: MockState) {
  let herbs = false;
  const lots = openLots(state)
    .filter((lot) => {
      if (!["USE_SOON", "REVIEW"].includes(lot.derivedStatus)) return false;
      if (lot.categoryCode !== "FRESH_HERB_CONDIMENT") return true;
      if (herbs) return false;
      herbs = true;
      return true;
    })
    .sort((a, b) => a.reviewDate.localeCompare(b.reviewDate));
  return c.useSoonViewDtoSchema.parse({
    items: lots.slice(0, 5),
    overflowCount: Math.max(0, lots.length - 5),
  });
}

export function createLotBatch(state: MockState, body: unknown) {
  const input = parse(c.createPantryLotBatchSchema, body);
  // Chỉ ghi vào trạng thái chung khi mọi dòng đều hợp lệ.
  const staged: MockState = { ...state, lots: [] };
  const createdLots = input.items.map(({ productCode, ...item }) =>
    createLot(staged, {
      ...item,
      clientCommandId: input.clientCommandId,
      ingredientId: productCode
        ? (c.findPantryProduct(productCode)?.ingredientId ?? null)
        : null,
    }),
  );
  const result = c.createPantryLotBatchResponseSchema.parse({
    createdLots,
    openDefrostReminder: state.queue.openDefrostReminder,
  });
  state.lots.push(...createdLots);
  return result;
}
