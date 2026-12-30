import { useId, useState, type KeyboardEvent } from "react";
import type { PantryBasketLine } from "../../../domain/pantryBasket";
import {
  CATEGORY_OPTIONS,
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

const ZONE_ICONS = {
  CHILLER: "/ingredient-icons/zone_chiller.webp",
  FREEZER: "/ingredient-icons/zone_freezer.webp",
  PANTRY_AMBIENT: "/ingredient-icons/zone_ambient.webp",
} as const;

function ZoneRow({
  line,
  disabled,
  onChange,
}: {
  line: PantryBasketLine;
  disabled: boolean;
  onChange: LineActions["update"];
}) {
  return (
    <div role="group" aria-label="Vị trí cất" className={styles.zoneGrid}>
      {(["CHILLER", "FREEZER", "PANTRY_AMBIENT"] as const).map((zone) => (
        <button
          key={zone}
          type="button"
          className={styles.zoneChoice}
          disabled={disabled}
          aria-pressed={line.storageZone === zone}
          onClick={() => onChange({ storageZone: zone })}
        >
          <img src={ZONE_ICONS[zone]} width={18} height={18} alt="" />
          <span>{STORAGE_ZONE_LABELS[zone]}</span>
        </button>
      ))}
    </div>
  );
}

function SizeAndDoneRow({
  line,
  disabled,
  onChange,
  onDone,
}: {
  line: PantryBasketLine;
  disabled: boolean;
  onChange: LineActions["update"];
  onDone: () => void;
}) {
  return (
    <div className={styles.editorRow}>
      <div
        role="group"
        aria-label="Lượng nguyên liệu"
        className={styles.sizeRow}
      >
        {(["SINGLE_MEAL", "MULTI_MEAL"] as const).map((size) => (
          <button
            key={size}
            type="button"
            className={styles.sizeChoice}
            disabled={disabled}
            aria-pressed={line.lotSize === size}
            onClick={() => onChange({ lotSize: size })}
          >
            {LOT_SIZE_LABELS[size]}
          </button>
        ))}
      </div>
      <button
        type="button"
        className={styles.doneButton}
        disabled={disabled}
        onClick={onDone}
      >
        Xong
      </button>
    </div>
  );
}

interface EditorExtraProps {
  id: string;
  line: PantryBasketLine;
  currentCat: string;
  showDate: boolean;
  showCategory: boolean;
  disabled: boolean;
  actions: LineActions;
  onToggleDate: () => void;
  onToggleCategory: () => void;
}

function EditorExtraLinks(p: EditorExtraProps) {
  return (
    <>
      <div className={styles.editorLinks}>
        <button
          type="button"
          className={styles.editorLinkBtn}
          aria-expanded={p.showDate}
          disabled={p.disabled}
          onClick={p.onToggleDate}
        >
          {p.showDate ? "Ẩn ngày trên gói" : "+ Thêm ngày in trên gói"}
        </button>
        <button
          type="button"
          className={styles.editorLinkBtn}
          aria-expanded={p.showCategory}
          disabled={p.disabled}
          onClick={p.onToggleCategory}
        >
          Đổi nhóm ▾
        </button>
      </div>
      {p.showDate ? (
        <div className={styles.dateField}>
          <label htmlFor={`${p.id}-date`}>Ngày in trên gói</label>
          <input
            id={`${p.id}-date`}
            type="date"
            onKeyDown={preventEnterSubmit}
            value={p.line.packageExpiryDate ?? ""}
            disabled={p.disabled}
            onChange={(event) =>
              p.actions.update({
                packageExpiryDate: event.target.value || null,
              })
            }
          />
        </div>
      ) : null}
      {p.showCategory ? (
        <div aria-label={`Nhóm hiện tại: ${p.currentCat}`}>
          <CategoryPicker
            selected={p.line.categoryCode}
            disabled={p.disabled}
            variant="compact"
            onSelect={(code) => {
              p.actions.category(code);
              p.onToggleCategory();
            }}
          />
        </div>
      ) : null}
    </>
  );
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
  const [showDate, setShowDate] = useState(Boolean(line.packageExpiryDate));
  const [showCategory, setShowCategory] = useState(false);
  const currentCat =
    CATEGORY_OPTIONS.find((c) => c.code === line.categoryCode)?.label ??
    "Chưa chọn";

  return (
    <div
      className={styles.editor}
      role="group"
      aria-label={`Sửa ${line.label}`}
    >
      <ZoneRow line={line} disabled={disabled} onChange={actions.update} />
      <SizeAndDoneRow
        line={line}
        disabled={disabled}
        onChange={actions.update}
        onDone={onDone}
      />
      <EditorExtraLinks
        id={id}
        line={line}
        currentCat={currentCat}
        showDate={showDate}
        showCategory={showCategory}
        disabled={disabled}
        actions={actions}
        onToggleDate={() => setShowDate((prev) => !prev)}
        onToggleCategory={() => setShowCategory((prev) => !prev)}
      />
    </div>
  );
}

function preventEnterSubmit(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key !== "Enter") return false;
  event.preventDefault();
  return true;
}
