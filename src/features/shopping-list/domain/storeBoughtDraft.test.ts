import type { SupplyNeedDto } from "@trinhquocthinh/contracts";
import { describe, expect, it } from "vitest";
import {
  createStoreBoughtDraft,
  splitStoreBoughtDraft,
  toggleStoreBoughtRow,
  toStoreFromBoughtItems,
  updateStoreBoughtCategory,
  updateStoreBoughtLotSize,
  updateStoreBoughtZone,
  validateStoreBoughtDraft,
} from "./storeBoughtDraft";

function makeBoughtItem(
  index: number,
  overrides: Partial<SupplyNeedDto> = {},
): SupplyNeedDto {
  const id = `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
  return {
    id,
    label: `Món ${index}`,
    normalizedKey: `mon ${index}`,
    ingredientId: "ing-pork",
    aisle: "MEAT_SEAFOOD",
    status: "BOUGHT",
    sourceRefs: [{ kind: "MANUAL" }],
    totalServingsForMain: null,
    pantryStockBadge: "NONE",
    hasUseSoonLot: false,
    storedLotId: null,
    isStorableCategory: true,
    defaultCategoryCode: "RAW_MEAT_SEAFOOD",
    defaultStorageZone: "CHILLER",
    defaultLotSize: "SINGLE_MEAL",
    ...overrides,
  };
}

describe("storeBoughtDraft", () => {
  it("tự tích sẵn mục có hạn và để trống nhóm, chưa tích với mục tự gõ", () => {
    const storable = makeBoughtItem(1, { label: "Thịt heo" });
    const manual = makeBoughtItem(2, {
      label: "Đồ tự gõ",
      ingredientId: null,
      aisle: "OTHER",
      isStorableCategory: false,
      defaultCategoryCode: null,
      defaultStorageZone: null,
      defaultLotSize: null,
    });

    const draft = createStoreBoughtDraft([storable, manual]);
    const { storableRows, manualRows } = splitStoreBoughtDraft(draft);

    expect(storableRows).toHaveLength(1);
    expect(storableRows[0]).toMatchObject({
      supplyNeedId: storable.id,
      selected: true,
      categoryCode: "RAW_MEAT_SEAFOOD",
      storageZone: "CHILLER",
      lotSize: "SINGLE_MEAL",
    });

    expect(manualRows).toHaveLength(1);
    expect(manualRows[0]).toMatchObject({
      supplyNeedId: manual.id,
      selected: false,
      categoryCode: null,
      storageZone: null,
      lotSize: null,
    });
  });

  it("chặn gửi nếu mục tự gõ được chọn nhưng chưa chọn nhóm (không tự đoán nhóm)", () => {
    const manual = makeBoughtItem(2, {
      label: "Nấm kim châm",
      ingredientId: null,
      isStorableCategory: false,
      defaultCategoryCode: null,
      defaultStorageZone: null,
      defaultLotSize: null,
    });

    let draft = createStoreBoughtDraft([manual]);
    draft = toggleStoreBoughtRow(draft, manual.id);

    const invalid = validateStoreBoughtDraft(draft);
    expect(invalid.canSubmit).toBe(false);
    expect(invalid.missingCategoryIds).toEqual([manual.id]);

    draft = updateStoreBoughtCategory(draft, manual.id, "LEAFY_VEG_TOFU");
    const valid = validateStoreBoughtDraft(draft);
    expect(valid.canSubmit).toBe(true);
    expect(valid.missingCategoryIds).toEqual([]);

    const payloadItems = toStoreFromBoughtItems(draft);
    expect(payloadItems).toEqual([
      {
        supplyNeedId: manual.id,
        categoryCodeOverride: "LEAFY_VEG_TOFU",
        storageZoneOverride: "CHILLER",
        lotSizeOverride: "SINGLE_MEAL",
      },
    ]);
  });

  it("chỉ gửi override khi người dùng đổi ngăn hoặc cỡ lô", () => {
    const storable = makeBoughtItem(1, { label: "Thịt ba chỉ" });
    let draft = createStoreBoughtDraft([storable]);

    expect(toStoreFromBoughtItems(draft)).toEqual([
      { supplyNeedId: storable.id },
    ]);

    draft = updateStoreBoughtZone(draft, storable.id, "FREEZER");
    draft = updateStoreBoughtLotSize(draft, storable.id, "MULTI_MEAL");

    expect(toStoreFromBoughtItems(draft)).toEqual([
      {
        supplyNeedId: storable.id,
        storageZoneOverride: "FREEZER",
        lotSizeOverride: "MULTI_MEAL",
      },
    ]);
  });

  it("giới hạn tối đa 50 mục được chọn trong một yêu cầu", () => {
    const items = Array.from({ length: 55 }, (_, idx) =>
      makeBoughtItem(idx + 1),
    );
    const draft = createStoreBoughtDraft(items);
    const selected = draft.filter((row) => row.selected);
    expect(selected).toHaveLength(50);
    expect(validateStoreBoughtDraft(draft).canSubmit).toBe(true);

    // Không cho chọn thêm mục thứ 51
    const row51 = draft[50]!;
    const afterToggle = toggleStoreBoughtRow(draft, row51.supplyNeedId);
    expect(afterToggle.filter((row) => row.selected)).toHaveLength(50);
  });
  it("bỏ qua mục chưa mua và mục đã cất, từ chối payload quá 50 mục", () => {
    expect(
      createStoreBoughtDraft([
        makeBoughtItem(1, { status: "OPEN" }),
        makeBoughtItem(2, {
          storedLotId: "11111111-1111-4111-8111-111111111111",
        }),
      ]),
    ).toEqual([]);
    const rows = createStoreBoughtDraft(
      Array.from({ length: 51 }, (_, i) => makeBoughtItem(i + 1)),
    ).map((row) => ({ ...row, selected: true }));
    expect(validateStoreBoughtDraft(rows).canSubmit).toBe(false);
    expect(() => toStoreFromBoughtItems(rows)).toThrow();
  });
});
