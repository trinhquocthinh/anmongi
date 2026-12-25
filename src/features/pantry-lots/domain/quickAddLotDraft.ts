import {
  shelfLifeCategories,
  type IngredientDto,
  type LotSize,
  type ShelfLifeCategoryCode,
  type StorageZone,
} from "@trinhquocthinh/contracts";

const MAX_LOT_LABEL_LENGTH = 120;

export interface QuickAddLotDraft {
  label: string;
  categoryCode: ShelfLifeCategoryCode | null;
  storageZone: StorageZone;
  lotSize: LotSize;
  packageExpiryDate: string;
}

export interface QuickAddValidationError {
  field: "label" | "categoryCode";
  message: string;
}

export function createInitialQuickAddDraft(): QuickAddLotDraft {
  return {
    label: "",
    categoryCode: null,
    storageZone: "CHILLER",
    lotSize: "SINGLE_MEAL",
    packageExpiryDate: "",
  };
}

function normalizeIngredientName(value: string): string {
  return value.normalize("NFC").trim().toLowerCase();
}

export function matchIngredientId(
  label: string,
  ingredients: readonly IngredientDto[],
): string | null {
  const normalized = normalizeIngredientName(label);
  if (normalized.length === 0) {
    return null;
  }
  const matches = ingredients.filter(
    (item) => normalizeIngredientName(item.name) === normalized,
  );
  return matches.length === 1 ? (matches[0]?.id ?? null) : null;
}

export function getCategoryDefaults(categoryCode: ShelfLifeCategoryCode): {
  storageZone: StorageZone;
  lotSize: LotSize;
} {
  const found = shelfLifeCategories.find(
    (item) => item.categoryCode === categoryCode,
  );
  return {
    storageZone: found?.defaultZone ?? "CHILLER",
    lotSize: found?.defaultSize ?? "SINGLE_MEAL",
  };
}

export function validateQuickAddDraft(
  draft: QuickAddLotDraft,
): QuickAddValidationError | null {
  const trimmed = draft.label.trim();
  if (trimmed.length === 0) {
    return { field: "label", message: "Vui lòng nhập tên nguyên liệu." };
  }
  if (trimmed.length > MAX_LOT_LABEL_LENGTH) {
    return {
      field: "label",
      message: `Tên nguyên liệu tối đa ${MAX_LOT_LABEL_LENGTH} ký tự.`,
    };
  }
  if (!draft.categoryCode) {
    return { field: "categoryCode", message: "Vui lòng chọn nhóm bảo quản." };
  }
  return null;
}
