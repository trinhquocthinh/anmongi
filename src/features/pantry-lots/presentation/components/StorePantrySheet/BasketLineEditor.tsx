import { useId, useState, type KeyboardEvent } from "react";
import type { PantryBasketLine } from "../../../domain/pantryBasket";
import {
  LOT_SIZE_LABELS,
  STORAGE_ZONE_LABELS,
} from "../../../domain/pantryLabels";
import { CategoryPicker } from "./ProductPicker";
import styles from "./StorePantrySheet.module.css";

export interface LineActions {
  rename: (label: string) => string | null;
  category: (code: NonNullable<PantryBasketLine["categoryCode"]>) => void;
  update: (
    patch: Partial<
      Pick<PantryBasketLine, "storageZone" | "lotSize" | "packageExpiryDate">
    >,
  ) => void;
}
export function BasketLineEditor({
  line,
  disabled,
  actions,
  onDone,
}: {
  line: PantryBasketLine;
  disabled: boolean;
  actions: LineActions;
  onDone: () => void;
}) {
  const id = useId();
  const [name, setName] = useState(line.label);
  const [error, setError] = useState<string | null>(null);
  const finish = () => {
    if (saveName()) onDone();
  };
  const saveName = () => {
    const message = actions.rename(name);
    setError(message);
    return !message;
  };
  return (
    <div
      className={styles.editor}
      role="group"
      aria-label={`Sửa ${line.label}`}
    >
      <NameField
        id={id}
        name={name}
        disabled={disabled}
        error={error}
        onChange={setName}
        onBlur={saveName}
        onDone={finish}
      />
      <CategoryPicker
        selected={line.categoryCode}
        disabled={disabled}
        onSelect={actions.category}
      />
      <ZoneAndSize line={line} disabled={disabled} actions={actions} />
      <label htmlFor={`${id}-date`}>Ngày in trên gói</label>
      <input
        id={`${id}-date`}
        type="date"
        onKeyDown={preventEnterSubmit}
        value={line.packageExpiryDate ?? ""}
        disabled={disabled}
        onChange={(event) =>
          actions.update({ packageExpiryDate: event.target.value || null })
        }
      />
      <button type="button" disabled={disabled} onClick={finish}>
        Xong
      </button>
    </div>
  );
}

function ZoneAndSize({
  line,
  disabled,
  actions,
}: {
  line: PantryBasketLine;
  disabled: boolean;
  actions: LineActions;
}) {
  return (
    <>
      <div role="group" aria-label="Vị trí cất" className={styles.zoneGrid}>
        {(["CHILLER", "FREEZER", "PANTRY_AMBIENT"] as const).map((zone) => (
          <button
            key={zone}
            type="button"
            disabled={disabled}
            aria-pressed={line.storageZone === zone}
            onClick={() => actions.update({ storageZone: zone })}
          >
            <img
              src={`/ingredient-icons/zone_${zone === "CHILLER" ? "chiller" : zone === "FREEZER" ? "freezer" : "ambient"}.webp`}
              width={32}
              height={32}
              alt=""
            />
            {STORAGE_ZONE_LABELS[zone]}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Cỡ lô" className={styles.sizeRow}>
        {(["SINGLE_MEAL", "MULTI_MEAL"] as const).map((size) => (
          <button
            key={size}
            type="button"
            disabled={disabled}
            aria-pressed={line.lotSize === size}
            onClick={() => actions.update({ lotSize: size })}
          >
            {LOT_SIZE_LABELS[size]}
          </button>
        ))}
      </div>
    </>
  );
}

function NameField({
  id,
  name,
  disabled,
  error,
  onChange,
  onBlur,
  onDone,
}: {
  id: string;
  name: string;
  disabled: boolean;
  error: string | null;
  onChange: (name: string) => void;
  onBlur: () => boolean;
  onDone: () => void;
}) {
  return (
    <>
      <label htmlFor={`${id}-name`}>Tên món</label>
      <input
        id={`${id}-name`}
        value={name}
        maxLength={120}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        onKeyDown={(event) => {
          if (preventEnterSubmit(event) && !event.nativeEvent.isComposing) {
            onDone();
          }
        }}
      />
      {error && (
        <p role="alert" id={`${id}-error`}>
          {error}
        </p>
      )}
    </>
  );
}

function preventEnterSubmit(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key !== "Enter") return false;
  event.preventDefault();
  return true;
}
