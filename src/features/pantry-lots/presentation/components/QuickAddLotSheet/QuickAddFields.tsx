import {
  LOT_SIZES,
  STORAGE_ZONES,
  type LotSize,
  type ShelfLifeCategoryCode,
  type StorageZone,
} from "@trinhquocthinh/contracts";
import type { RefObject } from "react";
import { getIngredientIconSrc } from "../../../../../shared/constants/ingredientIcons";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import {
  CATEGORY_OPTIONS,
  LOT_SIZE_LABELS,
  STORAGE_ZONE_LABELS,
} from "../../../domain/pantryLabels";
import styles from "./QuickAddLotSheet.module.css";

const CATEGORY_EXAMPLES: Readonly<Record<ShelfLifeCategoryCode, string>> = {
  RAW_MEAT_SEAFOOD: "thịt heo, ức gà, cá, tôm",
  FROZEN_PORTION: "thịt cá chia phần",
  LEAFY_VEG_TOFU: "cải thìa, đậu hũ, nấm",
  HARDY_VEG_FRUIT: "cà rốt, cà chua, bí",
  EGGS_DAIRY_CHILLED: "trứng gà, sữa mở nắp",
  FRESH_HERB_CONDIMENT: "ớt, chanh, hành lá, sả",
};

const ZONE_SUB_LABELS: Readonly<Record<StorageZone, string>> = {
  CHILLER: "4°C",
  FREEZER: "-18°C",
  PANTRY_AMBIENT: "Kệ bếp",
};

const ZONE_ICON_SRC: Readonly<Record<StorageZone, string>> = {
  CHILLER: "/ingredient-icons/zone_chiller.webp",
  FREEZER: "/ingredient-icons/zone_freezer.webp",
  PANTRY_AMBIENT: "/ingredient-icons/zone_ambient.webp",
};

const ZONE_ACTIVE_CLASS: Readonly<Record<StorageZone, string | undefined>> = {
  CHILLER: styles.zoneCardChillerActive,
  FREEZER: styles.zoneCardFreezerActive,
  PANTRY_AMBIENT: styles.zoneCardAmbientActive,
};

function CategoryOptionTile({
  option,
  isSelected,
  disabled,
  inputRef,
  onSelect,
}: {
  option: (typeof CATEGORY_OPTIONS)[number];
  isSelected: boolean;
  disabled: boolean;
  inputRef?: RefObject<HTMLInputElement | null> | undefined;
  onSelect: (code: ShelfLifeCategoryCode) => void;
}) {
  return (
    <label
      className={`${styles.categoryCard} ${styles.focusWithinRing} ${isSelected ? styles.categoryCardActive : ""}`}
    >
      <input
        ref={inputRef}
        type="radio"
        name="shelfLifeCategory"
        value={option.code}
        checked={isSelected}
        disabled={disabled}
        className={ui.srOnlyRadio}
        onChange={() => onSelect(option.code)}
      />
      <img
        src={getIngredientIconSrc(null, option.code)}
        alt=""
        aria-hidden="true"
        width={44}
        height={44}
        loading="lazy"
        decoding="async"
        className={styles.categoryIcon}
      />
      <span className={styles.categoryTitle}>{option.label}</span>
      <span className={styles.categoryExample} aria-hidden="true">
        {option.example ?? CATEGORY_EXAMPLES[option.code]}
      </span>
    </label>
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
          <CategoryOptionTile
            key={option.code}
            option={option}
            isSelected={selected === option.code}
            disabled={disabled}
            inputRef={index === 0 ? firstRadioRef : undefined}
            onSelect={onSelect}
          />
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

function ZoneOptionCard({
  zone,
  isSelected,
  disabled,
  onSelect,
}: {
  zone: StorageZone;
  isSelected: boolean;
  disabled: boolean;
  onSelect: (zone: StorageZone) => void;
}) {
  const activeClass = isSelected ? (ZONE_ACTIVE_CLASS[zone] ?? "") : "";
  return (
    <label
      className={`${styles.zoneCard} ${styles.focusWithinRing} ${activeClass}`}
    >
      <input
        type="radio"
        name="storageZone"
        value={zone}
        checked={isSelected}
        disabled={disabled}
        className={ui.srOnlyRadio}
        onChange={() => onSelect(zone)}
      />
      <img
        src={ZONE_ICON_SRC[zone]}
        alt=""
        aria-hidden="true"
        width={32}
        height={32}
        loading="lazy"
        decoding="async"
        className={styles.zoneCardIcon}
      />
      <span className={styles.zoneCardLabel}>{STORAGE_ZONE_LABELS[zone]}</span>
      <span className={styles.zoneCardSub} aria-hidden="true">
        {ZONE_SUB_LABELS[zone]}
      </span>
    </label>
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
    <fieldset
      className={styles.fieldset}
      aria-describedby={error ? errorId : undefined}
    >
      <legend className={styles.fieldLabel}>Vị trí cất</legend>
      <div className={styles.zoneGrid}>
        {STORAGE_ZONES.map((zone) => (
          <ZoneOptionCard
            key={zone}
            zone={zone}
            isSelected={storageZone === zone}
            disabled={disabled}
            onSelect={onSelect}
          />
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
    <fieldset className={styles.inlineFieldset}>
      <legend className={styles.inlineLegend}>Cỡ lô</legend>
      <div className={styles.sizePillRow}>
        {LOT_SIZES.map((value) => {
          const isSelected = lotSize === value;
          return (
            <label
              key={value}
              className={`${styles.sizePill} ${styles.focusWithinRing} ${isSelected ? styles.sizePillActive : ""}`}
            >
              <input
                type="radio"
                name="lotSize"
                value={value}
                checked={isSelected}
                disabled={disabled}
                className={ui.srOnlyRadio}
                onChange={() => onSelect(value)}
              />
              {LOT_SIZE_LABELS[value]}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
