import type { StorageZone } from "@trinhquocthinh/contracts";
import type { DragEvent } from "react";
import { getIngredientIconSrc } from "../../../../../shared/constants/ingredientIcons";
import type { PantryBasketLine } from "../../../domain/pantryBasket";
import type { LineActions } from "./BasketLineEditor";
import type { BasketGroupMeta } from "./BasketZonesView";
import { CategoryPicker } from "./ProductPicker";
import styles from "./StorePantrySheet.module.css";

export function GroupBanner({
  header,
  isDropTarget,
  onDragOverZone,
  onDropZone,
}: {
  header: BasketGroupMeta;
  isDropTarget: boolean;
  onDragOverZone: (zone: StorageZone, event: DragEvent) => void;
  onDropZone: (zone: StorageZone, event: DragEvent) => void;
}) {
  const zone = header.key === "TRIAGE" ? null : header.key;
  return (
    <div
      id={header.key === "TRIAGE" ? "pantry-triage" : undefined}
      data-group={header.key}
      data-drop-zone={zone ?? undefined}
      data-drop-active={isDropTarget ? "true" : "false"}
      className={styles.groupBanner}
      onDragOver={zone ? (e) => onDragOverZone(zone, e) : undefined}
      onDrop={zone ? (e) => onDropZone(zone, e) : undefined}
    >
      <div className={styles.zoneTitle}>
        {header.icon ? (
          <img src={header.icon} width={22} height={22} alt="" />
        ) : null}
        <span>{header.title}</span>
      </div>
      <span className={styles.zoneMeta}>{header.meta}</span>
    </div>
  );
}

export function NeedsCategoryBlock({
  selected,
  disabled,
  onSelect,
}: {
  selected: PantryBasketLine["categoryCode"];
  disabled: boolean;
  onSelect: LineActions["category"];
}) {
  return (
    <div className={styles.triageBlock}>
      <p className={styles.triagePrompt}>Cần chọn loại</p>
      <CategoryPicker
        selected={selected}
        disabled={disabled}
        variant="compact"
        onSelect={onSelect}
      />
    </div>
  );
}

export function Suggestions({
  line,
  disabled,
  onChoose,
}: {
  line: PantryBasketLine;
  disabled: boolean;
  onChoose: (product: NonNullable<PantryBasketLine["product"]>) => void;
}) {
  return (
    <div className={styles.triageBlock}>
      <p className={styles.triagePrompt}>Cần chọn món</p>
      <div className={styles.suggestions}>
        {line.candidates.map((p) => (
          <button
            type="button"
            key={p.code}
            disabled={disabled}
            className={styles.resolveChip}
            onClick={() => onChoose(p)}
          >
            <img
              src={getIngredientIconSrc(
                p.ingredientId,
                p.categoryCode,
                p.name,
                {
                  productCode: p.code,
                },
              )}
              width={20}
              height={20}
              alt=""
            />
            <span>{p.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
