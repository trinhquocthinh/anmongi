import {
  LOT_SIZES,
  STORAGE_ZONES,
  type LotSize,
  type ShelfLifeCategoryCode,
  type StorageZone,
} from "@trinhquocthinh/contracts";
import type { RefObject } from "react";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import {
  CATEGORY_OPTIONS,
  LOT_SIZE_LABELS,
  STORAGE_ZONE_LABELS,
} from "../../../domain/pantryLabels";
import pantryStyles from "../pantry.module.css";
import styles from "./QuickAddLotSheet.module.css";

function RadioChipGroup<T extends string>({
  legend,
  name,
  options,
  selected,
  disabled,
  error,
  errorId,
  onSelect,
}: {
  legend: string;
  name: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  selected: T;
  disabled: boolean;
  error?: string | null;
  errorId?: string;
  onSelect: (value: T) => void;
}) {
  return (
    <fieldset
      className={styles.fieldset}
      aria-describedby={error && errorId ? errorId : undefined}
    >
      <legend className={styles.fieldLabel}>{legend}</legend>
      <div className={pantryStyles.chipRow}>
        {options.map((option) => (
          <label
            key={option.value}
            className={`${ui.chip} ${styles.focusWithinRing} ${selected === option.value ? ui.chipSelected : ""}`}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={selected === option.value}
              disabled={disabled}
              className={ui.srOnlyRadio}
              onChange={() => onSelect(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
      {error && errorId ? (
        <p id={errorId} role="alert" className={ui.actionAlert}>
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

export function CategoryRadioGrid({
  selected,
  disabled,
  error,
  errorId,
  firstRadioRef,
  onSelect,
}: {
  selected: ShelfLifeCategoryCode | null;
  disabled: boolean;
  error: string | null;
  errorId: string;
  firstRadioRef: RefObject<HTMLInputElement | null>;
  onSelect: (code: ShelfLifeCategoryCode) => void;
}) {
  return (
    <fieldset
      className={styles.fieldset}
      aria-describedby={error ? errorId : undefined}
    >
      <legend className={styles.fieldLabel}>Nhóm bảo quản</legend>
      <div className={styles.categoryGrid}>
        {CATEGORY_OPTIONS.map((option, index) => (
          <label
            key={option.code}
            className={`${styles.categoryCard} ${styles.focusWithinRing} ${selected === option.code ? ui.chipSelected : ""}`}
          >
            <input
              ref={index === 0 ? firstRadioRef : undefined}
              type="radio"
              name="shelfLifeCategory"
              value={option.code}
              checked={selected === option.code}
              disabled={disabled}
              className={ui.srOnlyRadio}
              onChange={() => onSelect(option.code)}
            />
            <span className={styles.categoryTitle}>{option.label}</span>
            {option.example ? (
              <span className={`${ui.captionText} ${pantryStyles.mutedText}`}>
                {`(${option.example})`}
              </span>
            ) : null}
          </label>
        ))}
      </div>
      {error ? (
        <p id={errorId} role="alert" className={ui.actionAlert}>
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

export function StorageZoneField({
  storageZone,
  disabled,
  error,
  errorId,
  onSelect,
}: {
  storageZone: StorageZone;
  disabled: boolean;
  error: string | null;
  errorId: string;
  onSelect: (zone: StorageZone) => void;
}) {
  return (
    <RadioChipGroup
      legend="Vị trí cất"
      name="storageZone"
      options={STORAGE_ZONES.map((value) => ({
        value,
        label: STORAGE_ZONE_LABELS[value],
      }))}
      selected={storageZone}
      disabled={disabled}
      error={error}
      errorId={errorId}
      onSelect={onSelect}
    />
  );
}

export function LotSizeField({
  lotSize,
  disabled,
  onSelect,
}: {
  lotSize: LotSize;
  disabled: boolean;
  onSelect: (size: LotSize) => void;
}) {
  return (
    <RadioChipGroup
      legend="Cỡ lô"
      name="lotSize"
      options={LOT_SIZES.map((value) => ({
        value,
        label: LOT_SIZE_LABELS[value],
      }))}
      selected={lotSize}
      disabled={disabled}
      onSelect={onSelect}
    />
  );
}
