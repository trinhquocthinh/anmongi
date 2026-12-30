import type { StorageZone } from "@trinhquocthinh/contracts";
import type { DragEvent, TouchEvent } from "react";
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
  LOT_SIZE_LABELS,
  STORAGE_ZONE_LABELS,
} from "../../../domain/pantryLabels";
import { BasketLineEditor, type LineActions } from "./BasketLineEditor";
import {
  GroupBanner,
  NeedsCategoryBlock,
  Suggestions,
} from "./BasketLineParts";
import type { BasketGroupKey, BasketGroupMeta } from "./BasketZonesView";
import styles from "./StorePantrySheet.module.css";

interface BasketLineRowProps {
  line: PantryBasketLine;
  group: BasketGroupKey;
  groupHeader: BasketGroupMeta | null;
  isDragging: boolean;
  isDropTarget: boolean;
  disabled: boolean;
  editing: boolean;
  actions: LineActions;
  onDragStart: () => void;
  onDragEnd: () => void;
  onTouchMoveDrag: (event: TouchEvent) => void;
  onTouchEndDrag: () => void;
  onDragOverZone: (zone: StorageZone, event: DragEvent) => void;
  onDropZone: (zone: StorageZone, event: DragEvent) => void;
  onToggleEdit: () => void;
  onCloseEdit: () => void;
  onRemove: () => void;
  onChoose: (product: NonNullable<PantryBasketLine["product"]>) => void;
}

function LineBody({
  props,
  status,
  closeEditor,
}: {
  props: BasketLineRowProps;
  status: ReturnType<typeof getLineStatus>;
  closeEditor: () => void;
}) {
  const { line, disabled, editing, actions } = props;
  return (
    <>
      <LineSummary
        line={line}
        canDrag={status === "READY" && !disabled && !editing}
        disabled={disabled}
        editing={editing}
        onTouchStartDrag={props.onDragStart}
        onTouchMoveDrag={props.onTouchMoveDrag}
        onTouchEndDrag={props.onTouchEndDrag}
        onEdit={props.onToggleEdit}
        onRemove={props.onRemove}
      />
      {status === "NEEDS_PRODUCT" ? (
        <Suggestions
          line={line}
          disabled={disabled}
          onChoose={(product) => {
            props.onChoose(product);
            closeEditor();
          }}
        />
      ) : null}
      {status === "NEEDS_CATEGORY" ? (
        <NeedsCategoryBlock
          selected={line.categoryCode}
          disabled={disabled}
          onSelect={actions.category}
        />
      ) : null}
      {editing ? (
        <BasketLineEditor
          line={line}
          disabled={disabled}
          actions={actions}
          onDone={closeEditor}
        />
      ) : null}
    </>
  );
}

export function BasketLineRow(props: BasketLineRowProps) {
  const { line, group, groupHeader, disabled, editing } = props;
  const status = getLineStatus(line);
  const zone = group === "TRIAGE" ? null : group;
  const closeEditor = () => {
    props.onCloseEdit();
    document.getElementById(`basket-${line.id}`)?.focus();
  };
  return (
    <li
      id={`basket-${line.id}`}
      tabIndex={-1}
      data-group={group}
      data-drop-zone={zone ?? undefined}
      className={styles.lineSlot}
      onDragOver={zone ? (e) => props.onDragOverZone(zone, e) : undefined}
      onDrop={zone ? (e) => props.onDropZone(zone, e) : undefined}
    >
      {groupHeader ? (
        <GroupBanner
          header={groupHeader}
          isDropTarget={props.isDropTarget}
          onDragOverZone={props.onDragOverZone}
          onDropZone={props.onDropZone}
        />
      ) : null}
      <div
        data-group={group}
        data-dragging={props.isDragging ? "true" : "false"}
        data-drop-active={props.isDropTarget ? "true" : "false"}
        draggable={status === "READY" && !disabled && !editing}
        onDragStart={(e) => {
          e.dataTransfer.setData("text/plain", line.id);
          e.dataTransfer.effectAllowed = "move";
          props.onDragStart();
        }}
        onDragEnd={props.onDragEnd}
        className={status === "READY" ? styles.lineCard : styles.triageItem}
      >
        <LineBody props={props} status={status} closeEditor={closeEditor} />
      </div>
    </li>
  );
}

interface LineSummaryProps {
  line: PantryBasketLine;
  canDrag: boolean;
  disabled: boolean;
  editing: boolean;
  onTouchStartDrag: () => void;
  onTouchMoveDrag: (event: TouchEvent) => void;
  onTouchEndDrag: () => void;
  onEdit: () => void;
  onRemove: () => void;
}

function LineSummary(p: LineSummaryProps) {
  const { line, canDrag, disabled, editing } = p;
  const date = computePreviewReviewDate(line);
  const iconSrc = getIngredientIconSrc(
    line.product?.ingredientId,
    line.categoryCode,
    line.label,
    { productCode: line.product?.code },
  );
  return (
    <div className={styles.lineSummary}>
      {canDrag ? (
        <span
          className={styles.dragHandle}
          aria-hidden="true"
          title="Kéo sang ngăn khác"
          onTouchStart={p.onTouchStartDrag}
          onTouchMove={p.onTouchMoveDrag}
          onTouchEnd={p.onTouchEndDrag}
          onTouchCancel={p.onTouchEndDrag}
        >
          ⋮⋮
        </span>
      ) : null}
      <img src={iconSrc} width={36} height={36} alt="" />
      <div className={styles.lineText}>
        <strong>{line.label}</strong>
        {line.storageZone && date ? (
          <span className={styles.lineMeta}>
            {STORAGE_ZONE_LABELS[line.storageZone]}
            {line.lotSize ? ` · ${LOT_SIZE_LABELS[line.lotSize]}` : ""} · Nhắc
            xem lại {formatDayMonth(date)}
          </span>
        ) : null}
      </div>
      <div className={styles.rowActions}>
        <button
          type="button"
          className={styles.rowButton}
          aria-label={`Sửa ${line.label}`}
          aria-expanded={editing}
          disabled={disabled}
          onClick={p.onEdit}
        >
          Sửa
        </button>
        <button
          type="button"
          className={`${styles.rowButton} ${styles.removeButton}`}
          aria-label={`Bỏ ${line.label}`}
          disabled={disabled}
          onClick={p.onRemove}
        >
          Bỏ
        </button>
      </div>
    </div>
  );
}
