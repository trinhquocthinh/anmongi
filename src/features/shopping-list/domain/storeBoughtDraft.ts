import {
  shelfLifeCategories,
  storeFromBoughtSchema,
  type LotSize,
  type ShelfLifeCategoryCode,
  type StorageZone,
  type StoreFromBoughtInput,
  type SupplyNeedDto,
} from "@trinhquocthinh/contracts";

const MAX_STORE_BOUGHT_ITEMS = 50;
export interface StoreBoughtDraftRow {
  supplyNeedId: string;
  label: string;
  isStorableCategory: boolean;
  selected: boolean;
  defaultCategoryCode: ShelfLifeCategoryCode | null;
  defaultStorageZone: StorageZone | null;
  defaultLotSize: LotSize | null;
  categoryCode: ShelfLifeCategoryCode | null;
  storageZone: StorageZone | null;
  lotSize: LotSize | null;
}
export type StoreBoughtDraft = readonly StoreBoughtDraftRow[];

export function createStoreBoughtDraft(
  items: readonly SupplyNeedDto[],
): StoreBoughtDraftRow[] {
  let selectedCount = 0;
  return items
    .filter((item) => item.status === "BOUGHT" && item.storedLotId === null)
    .map((item) => {
      const selected =
        item.isStorableCategory && selectedCount < MAX_STORE_BOUGHT_ITEMS;
      if (selected) selectedCount++;
      return {
        supplyNeedId: item.id,
        label: item.label,
        isStorableCategory: item.isStorableCategory,
        selected,
        defaultCategoryCode: item.defaultCategoryCode,
        defaultStorageZone: item.defaultStorageZone,
        defaultLotSize: item.defaultLotSize,
        categoryCode: item.isStorableCategory ? item.defaultCategoryCode : null,
        storageZone: item.isStorableCategory ? item.defaultStorageZone : null,
        lotSize: item.isStorableCategory ? item.defaultLotSize : null,
      };
    });
}
export function splitStoreBoughtDraft(draft: StoreBoughtDraft) {
  return {
    storableRows: draft.filter((row) => row.isStorableCategory),
    manualRows: draft.filter((row) => !row.isStorableCategory),
  };
}
export function toggleStoreBoughtRow(
  draft: StoreBoughtDraft,
  id: string,
): StoreBoughtDraftRow[] {
  const full =
    draft.filter((row) => row.selected).length >= MAX_STORE_BOUGHT_ITEMS;
  return draft.map((row) =>
    row.supplyNeedId === id && (row.selected || !full)
      ? { ...row, selected: !row.selected }
      : row,
  );
}
function updateRow(
  draft: StoreBoughtDraft,
  id: string,
  patch: Partial<StoreBoughtDraftRow>,
): StoreBoughtDraftRow[] {
  return draft.map((row) =>
    row.supplyNeedId === id ? { ...row, ...patch } : row,
  );
}
export function updateStoreBoughtCategory(
  draft: StoreBoughtDraft,
  id: string,
  categoryCode: ShelfLifeCategoryCode,
): StoreBoughtDraftRow[] {
  const category = shelfLifeCategories.find(
    (item) => item.categoryCode === categoryCode,
  );
  return updateRow(draft, id, {
    categoryCode,
    storageZone: category?.defaultZone ?? null,
    lotSize: category?.defaultSize ?? null,
  });
}
export function updateStoreBoughtZone(
  draft: StoreBoughtDraft,
  id: string,
  storageZone: StorageZone,
): StoreBoughtDraftRow[] {
  return updateRow(draft, id, { storageZone });
}
export function updateStoreBoughtLotSize(
  draft: StoreBoughtDraft,
  id: string,
  lotSize: LotSize,
): StoreBoughtDraftRow[] {
  return updateRow(draft, id, { lotSize });
}
export function validateStoreBoughtDraft(draft: StoreBoughtDraft) {
  const selected = draft.filter((row) => row.selected);
  const missingCategoryIds = selected
    .filter((row) => !row.categoryCode)
    .map((row) => row.supplyNeedId);
  return {
    canSubmit:
      selected.length > 0 &&
      selected.length <= MAX_STORE_BOUGHT_ITEMS &&
      missingCategoryIds.length === 0,
    missingCategoryIds,
  };
}
export function toStoreFromBoughtItems(
  draft: StoreBoughtDraft,
): StoreFromBoughtInput["items"] {
  if (!validateStoreBoughtDraft(draft).canSubmit)
    throw new Error("Vui lòng chọn từ 1 đến 50 mục và chọn nhóm cho từng mục.");
  const items = draft
    .filter((row) => row.selected)
    .map((row) => ({
      supplyNeedId: row.supplyNeedId,
      ...(row.categoryCode !== row.defaultCategoryCode ||
      !row.isStorableCategory
        ? { categoryCodeOverride: row.categoryCode }
        : {}),
      ...(row.storageZone !== row.defaultStorageZone || !row.isStorableCategory
        ? { storageZoneOverride: row.storageZone }
        : {}),
      ...(row.lotSize !== row.defaultLotSize || !row.isStorableCategory
        ? { lotSizeOverride: row.lotSize }
        : {}),
    }));
  return storeFromBoughtSchema.shape.items.parse(items);
}
