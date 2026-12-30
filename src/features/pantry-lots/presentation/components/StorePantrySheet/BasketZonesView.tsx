import type { StorageZone } from "@trinhquocthinh/contracts";
import type { DragEvent } from "react";
import {
  MAX_BASKET_LINES,
  chooseProduct,
  getLineStatus,
  removeLine,
  type PantryBasketLine,
} from "../../../domain/pantryBasket";
import { STORAGE_ZONE_LABELS } from "../../../domain/pantryLabels";
import { BasketLineRow } from "./BasketLineRow";
import type { useBasketForm } from "./useBasketForm";
import { useZoneDrag } from "./useZoneDrag";
import styles from "./StorePantrySheet.module.css";

export type BasketGroupKey = "TRIAGE" | StorageZone;

export interface BasketGroupMeta {
  key: BasketGroupKey;
  title: string;
  meta: string;
  icon: string | null;
}

const ZONE_META: ReadonlyArray<{
  code: StorageZone;
  temp: string;
  icon: string;
  emptyText: string;
}> = [
  {
    code: "CHILLER",
    temp: "4°C",
    icon: "/ingredient-icons/zone_chiller.webp",
    emptyText: "Kéo thả món vào ngăn mát",
  },
  {
    code: "FREEZER",
    temp: "-18°C",
    icon: "/ingredient-icons/zone_freezer.webp",
    emptyText: "Kéo thả món vào ngăn đông",
  },
  {
    code: "PANTRY_AMBIENT",
    temp: "Kệ bếp",
    icon: "/ingredient-icons/zone_ambient.webp",
    emptyText: "Kéo thả món ra bên ngoài",
  },
];

function getLineGroup(line: PantryBasketLine): BasketGroupKey {
  if (getLineStatus(line) !== "READY") return "TRIAGE";
  return line.storageZone ?? "CHILLER";
}

function getGroupMeta(key: BasketGroupKey, count: number): BasketGroupMeta {
  if (key === "TRIAGE") {
    return {
      key,
      title: `Cần bạn chọn nhanh (${count})`,
      meta: "Chạm 1 lần để xếp tủ",
      icon: null,
    };
  }
  const zone = ZONE_META.find((m) => m.code === key)!;
  return {
    key,
    title: STORAGE_ZONE_LABELS[key],
    meta: `${count} món · ${zone.temp}`,
    icon: zone.icon,
  };
}

function EmptyZonesPreview({
  occupied,
  isDraggingAny,
  dropZone,
  onDragOverZone,
  onDropZone,
  onDragLeave,
}: {
  occupied: Set<BasketGroupKey>;
  isDraggingAny: boolean;
  dropZone: StorageZone | null;
  onDragOverZone: (zone: StorageZone, event: DragEvent) => void;
  onDropZone: (zone: StorageZone, event: DragEvent) => void;
  onDragLeave: () => void;
}) {
  const emptyZones = ZONE_META.filter((z) => !occupied.has(z.code));
  if (!emptyZones.length) return null;
  return (
    <div
      className={styles.emptyZones}
      data-dragging-any={isDraggingAny ? "true" : "false"}
      aria-hidden="true"
    >
      {emptyZones.map((zone) => (
        <div
          key={zone.code}
          data-zone={zone.code}
          data-drop-zone={zone.code}
          data-drop-active={dropZone === zone.code ? "true" : "false"}
          className={styles.emptyZoneCard}
          onDragOver={(event) => onDragOverZone(zone.code, event)}
          onDragLeave={onDragLeave}
          onDrop={(event) => onDropZone(zone.code, event)}
        >
          <div className={styles.zoneHeader}>
            <div className={styles.zoneTitle}>
              <img src={zone.icon} width={20} height={20} alt="" />
              <span>{STORAGE_ZONE_LABELS[zone.code]}</span>
            </div>
            <span className={styles.zoneMeta}>0 món · {zone.temp}</span>
          </div>
          <p className={styles.zoneEmpty}>{zone.emptyText}</p>
        </div>
      ))}
    </div>
  );
}

function summarizeGroups(basket: readonly PantryBasketLine[]) {
  const counts = new Map<BasketGroupKey, number>();
  const firstIds = new Map<BasketGroupKey, string>();
  for (const line of basket) {
    const group = getLineGroup(line);
    counts.set(group, (counts.get(group) ?? 0) + 1);
    if (!firstIds.has(group)) firstIds.set(group, line.id);
  }
  return { counts, firstIds };
}

interface BasketZonesViewProps {
  form: ReturnType<typeof useBasketForm>;
  editingLineId: string | null;
  onEditChange: (id: string | null) => void;
}

function BasketRowList({
  form,
  editingLineId,
  drag,
  counts,
  firstIds,
  onEditChange,
}: BasketZonesViewProps & {
  drag: ReturnType<typeof useZoneDrag>;
  counts: Map<BasketGroupKey, number>;
  firstIds: Map<BasketGroupKey, string>;
}) {
  return (
    <ul
      className={styles.zoneStack}
      aria-label={`Danh sách cất vào tủ lạnh, tối đa ${MAX_BASKET_LINES} món`}
    >
      {form.basket.map((line) => {
        const group = getLineGroup(line);
        const groupHeader =
          firstIds.get(group) === line.id
            ? getGroupMeta(group, counts.get(group) ?? 1)
            : null;
        return (
          <BasketLineRow
            key={line.id}
            line={line}
            group={group}
            groupHeader={groupHeader}
            isDragging={drag.draggedId === line.id}
            isDropTarget={group !== "TRIAGE" && drag.dropZone === group}
            disabled={form.store.isSubmitting}
            editing={editingLineId === line.id}
            actions={form.actions(line.id)}
            onDragStart={() => drag.setDraggedId(line.id)}
            onDragEnd={drag.clearDrag}
            onTouchMoveDrag={drag.onTouchMove}
            onTouchEndDrag={drag.onTouchEnd}
            onDragOverZone={drag.onDragOverZone}
            onDropZone={drag.onDropZone}
            onToggleEdit={() =>
              onEditChange(editingLineId === line.id ? null : line.id)
            }
            onCloseEdit={() => onEditChange(null)}
            onRemove={() => {
              if (editingLineId === line.id) onEditChange(null);
              form.changeBasket(removeLine(form.basket, line.id));
            }}
            onChoose={(p) =>
              form.accept(chooseProduct(form.basket, line.id, p))
            }
          />
        );
      })}
    </ul>
  );
}

export function BasketZonesView(props: BasketZonesViewProps) {
  const drag = useZoneDrag((id, zone) =>
    props.form.actions(id).update({ storageZone: zone }),
  );
  const { counts, firstIds } = summarizeGroups(props.form.basket);

  return (
    <div className={styles.basketWrap}>
      <BasketRowList
        {...props}
        drag={drag}
        counts={counts}
        firstIds={firstIds}
      />
      <EmptyZonesPreview
        occupied={new Set(counts.keys())}
        isDraggingAny={Boolean(drag.draggedId)}
        dropZone={drag.dropZone}
        onDragOverZone={drag.onDragOverZone}
        onDropZone={drag.onDropZone}
        onDragLeave={() => drag.setZone(null)}
      />
    </div>
  );
}
