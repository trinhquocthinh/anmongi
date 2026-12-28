import { useState } from "react";
import { getIngredientIconSrc } from "../../../../../shared/constants/ingredientIcons";
import {
  getLineStatus,
  type PantryBasketLine,
} from "../../../domain/pantryBasket";
import {
  computePreviewReviewDate,
  formatDayMonth,
} from "../../../domain/pantryDates";
import {
  CATEGORY_OPTIONS,
  STORAGE_ZONE_LABELS,
} from "../../../domain/pantryLabels";
import { BasketLineEditor, type LineActions } from "./BasketLineEditor";
import { CategoryPicker } from "./ProductPicker";
import styles from "./StorePantrySheet.module.css";

export function BasketLineRow({
  line,
  disabled,
  actions,
  onRemove,
  onChoose,
}: {
  line: PantryBasketLine;
  disabled: boolean;
  actions: LineActions;
  onRemove: () => void;
  onChoose: (product: NonNullable<PantryBasketLine["product"]>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const status = getLineStatus(line);
  const closeEditor = () => {
    setEditing(false);
    // Nút vừa bấm biến mất, trả tiêu điểm về dòng để bàn phím không lạc chỗ
    document.getElementById(`basket-${line.id}`)?.focus();
  };
  return (
    <li id={`basket-${line.id}`} tabIndex={-1} className={styles.line}>
      <LineSummary
        line={line}
        disabled={disabled}
        editing={editing}
        onEdit={() => setEditing(!editing)}
        onRemove={onRemove}
      />
      {status === "NEEDS_PRODUCT" && (
        <Suggestions
          line={line}
          disabled={disabled}
          onChoose={(product) => {
            onChoose(product);
            closeEditor();
          }}
        />
      )}
      {status === "NEEDS_CATEGORY" && (
        <div>
          <p>Cần chọn loại</p>
          <CategoryPicker
            selected={line.categoryCode}
            disabled={disabled}
            onSelect={actions.category}
          />
        </div>
      )}
      {editing && (
        <BasketLineEditor
          line={line}
          disabled={disabled}
          actions={actions}
          onDone={closeEditor}
        />
      )}
    </li>
  );
}

function Suggestions({
  line,
  disabled,
  onChoose,
}: {
  line: PantryBasketLine;
  disabled: boolean;
  onChoose: (product: NonNullable<PantryBasketLine["product"]>) => void;
}) {
  return (
    <div className={styles.suggestions}>
      <p>Cần chọn món</p>
      {line.candidates.map((p) => (
        <button
          type="button"
          key={p.code}
          disabled={disabled}
          onClick={() => onChoose(p)}
        >
          {p.name}
        </button>
      ))}
    </div>
  );
}

function LineSummary({
  line,
  disabled,
  editing,
  onEdit,
  onRemove,
}: {
  line: PantryBasketLine;
  disabled: boolean;
  editing: boolean;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const date = computePreviewReviewDate(line);
  return (
    <div className={styles.lineSummary}>
      <img
        src={getIngredientIconSrc(
          line.product?.ingredientId,
          line.categoryCode,
          line.label,
        )}
        width={36}
        height={36}
        alt=""
      />
      <div className={styles.lineText}>
        <strong>{line.label}</strong>
        {line.categoryCode && (
          <span className={styles.categoryLabel}>
            {CATEGORY_OPTIONS.find((c) => c.code === line.categoryCode)?.label}
          </span>
        )}
        {line.storageZone && date && (
          <span>
            {STORAGE_ZONE_LABELS[line.storageZone]} · Nhắc xem lại{" "}
            {formatDayMonth(date)}
          </span>
        )}
      </div>
      <button
        type="button"
        aria-label={`Sửa ${line.label}`}
        aria-expanded={editing}
        disabled={disabled}
        onClick={onEdit}
      >
        Sửa
      </button>
      <button
        type="button"
        aria-label={`Bỏ ${line.label}`}
        disabled={disabled}
        onClick={onRemove}
      >
        Bỏ
      </button>
    </div>
  );
}
