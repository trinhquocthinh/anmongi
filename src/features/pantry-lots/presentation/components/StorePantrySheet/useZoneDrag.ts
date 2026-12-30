import type { StorageZone } from "@trinhquocthinh/contracts";
import { useRef, useState, type DragEvent, type TouchEvent } from "react";

function findZoneAtPoint(x: number, y: number): StorageZone | null {
  const el = document.elementFromPoint?.(x, y);
  const value = el
    ?.closest?.("[data-drop-zone]")
    ?.getAttribute("data-drop-zone");
  if (
    value === "CHILLER" ||
    value === "FREEZER" ||
    value === "PANTRY_AMBIENT"
  ) {
    return value;
  }
  return null;
}

export function useZoneDrag(
  updateZone: (id: string, zone: StorageZone) => void,
) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropZone, setDropZone] = useState<StorageZone | null>(null);
  const dropZoneRef = useRef<StorageZone | null>(null);
  const setZone = (zone: StorageZone | null) => {
    dropZoneRef.current = zone;
    setDropZone(zone);
  };
  return {
    draggedId,
    dropZone,
    setDraggedId,
    setZone,
    onDragOverZone: (zone: StorageZone, event: DragEvent) => {
      if (!draggedId) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      if (dropZoneRef.current !== zone) setZone(zone);
    },
    onDropZone: (zone: StorageZone, event: DragEvent) => {
      event.preventDefault();
      const id = draggedId ?? event.dataTransfer.getData("text/plain");
      if (id) updateZone(id, zone);
      setDraggedId(null);
      setZone(null);
    },
    onTouchMove: (event: TouchEvent) => {
      const touch = event.touches[0];
      if (draggedId && touch) {
        setZone(findZoneAtPoint(touch.clientX, touch.clientY));
      }
    },
    onTouchEnd: () => {
      if (draggedId && dropZoneRef.current) {
        updateZone(draggedId, dropZoneRef.current);
      }
      setDraggedId(null);
      setZone(null);
    },
    clearDrag: () => {
      setDraggedId(null);
      setZone(null);
    },
  };
}
