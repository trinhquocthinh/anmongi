import {
  findPantryProductByExactName,
  shelfLifeCategoryCodeSchema,
} from "@trinhquocthinh/contracts";
import {
  CATEGORY_OPTIONS,
  LOT_SIZE_LABELS,
  STORAGE_ZONE_LABELS,
} from "../../../../../shared/constants/pantryLabels";
import {
  computePreviewReviewDate,
  formatDayMonth,
} from "../../../../pantry-lots/domain/pantryDates";
import type { StoreBoughtDraftRow } from "../../../domain/storeBoughtDraft";
import {
  updateStoreBoughtCategory,
  updateStoreBoughtLotSize,
  updateStoreBoughtZone,
  type StoreBoughtDraft,
} from "../../../domain/storeBoughtDraft";
import type { Dispatch, SetStateAction } from "react";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import styles from "../shoppingList.module.css";
type UpdateDraft = Dispatch<SetStateAction<StoreBoughtDraft>>;
function ChoiceChips<T extends string>({
  labels,
  value,
  label,
  disabled,
  onSelect,
}: {
  labels: Readonly<Record<T, string>>;
  value: T | null;
  label: string;
  disabled: boolean;
  onSelect: (value: T) => void;
}) {
  return (
    <div className={styles.controls} role="group" aria-label={label}>
      {(Object.keys(labels) as T[]).map((key) => (
        <button
          key={key}
          type="button"
          className={ui.secondaryControl}
          aria-pressed={key === value}
          disabled={disabled}
          onClick={() => onSelect(key)}
        >
          {labels[key]}
        </button>
      ))}
    </div>
  );
}
function CategoryPicker({
  row,
  disabled,
  setDraft,
}: {
  row: StoreBoughtDraftRow;
  disabled: boolean;
  setDraft: UpdateDraft;
}) {
  return (
    <>
      {!row.isStorableCategory && (
        <label className={styles.field}>
          Nhóm của {row.label}
          <select
            className={ui.textInput}
            value={row.categoryCode ?? ""}
            disabled={disabled}
            onChange={(event) => {
              const code = shelfLifeCategoryCodeSchema.safeParse(
                event.target.value,
              );
              if (code.success)
                setDraft((d) =>
                  updateStoreBoughtCategory(d, row.supplyNeedId, code.data),
                );
            }}
          >
            <option value="">Chọn nhóm</option>
            {CATEGORY_OPTIONS.map((category) => (
              <option key={category.code} value={category.code}>
                {category.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
function RowOptions({
  row,
  setDraft,
  disabled,
}: {
  row: StoreBoughtDraftRow;
  setDraft: UpdateDraft;
  disabled: boolean;
}) {
  const date = computePreviewReviewDate({
    categoryCode: row.categoryCode,
    storageZone: row.storageZone,
    product: findPantryProductByExactName(row.label) ?? null,
    packageExpiryDate: null,
  });
  return (
    <>
      {!row.isStorableCategory && (
        <CategoryPicker row={row} disabled={disabled} setDraft={setDraft} />
      )}
      {row.selected && !row.categoryCode && (
        <p className={ui.captionText}>Chọn nhóm để cất mục này vào Tủ lạnh.</p>
      )}
      {row.categoryCode && (
        <>
          <ChoiceChips
            labels={STORAGE_ZONE_LABELS}
            value={row.storageZone}
            label={`Ngăn của ${row.label}`}
            disabled={disabled}
            onSelect={(zone) =>
              setDraft((d) => updateStoreBoughtZone(d, row.supplyNeedId, zone))
            }
          />
          <ChoiceChips
            labels={LOT_SIZE_LABELS}
            value={row.lotSize}
            label={`Cỡ lô của ${row.label}`}
            disabled={disabled}
            onSelect={(size) =>
              setDraft((d) =>
                updateStoreBoughtLotSize(d, row.supplyNeedId, size),
              )
            }
          />
        </>
      )}
      {date && (
        <p className={ui.captionText}>Mốc kiểm tra {formatDayMonth(date)}</p>
      )}
    </>
  );
}
export function StoreBoughtRow({
  row,
  disabled,
  onToggle,
  setDraft,
}: {
  row: StoreBoughtDraftRow;
  disabled: boolean;
  onToggle: () => void;
  setDraft: UpdateDraft;
}) {
  return (
    <li className={ui.card}>
      <label className={styles.storeCheck}>
        <input
          type="checkbox"
          checked={row.selected}
          disabled={disabled}
          aria-label={`Cất ${row.label}`}
          onChange={onToggle}
        />
        <strong>{row.label}</strong>
      </label>
      <RowOptions row={row} disabled={disabled} setDraft={setDraft} />
    </li>
  );
}
