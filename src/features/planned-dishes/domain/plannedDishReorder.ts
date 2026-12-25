export const MAX_PLANNED_DISHES = 7;

export interface ItemVerticalRect {
  top: number;
  height: number;
}

export function moveItemByStep(
  ids: readonly string[],
  index: number,
  delta: -1 | 1,
): string[] | null {
  const targetIndex = index + delta;
  if (
    index < 0 ||
    index >= ids.length ||
    targetIndex < 0 ||
    targetIndex >= ids.length
  ) {
    return null;
  }
  const next = [...ids];
  const current = next[index];
  const swap = next[targetIndex];
  if (current === undefined || swap === undefined) return null;
  next[index] = swap;
  next[targetIndex] = current;
  return next;
}

export function moveItemToIndex(
  ids: readonly string[],
  fromIndex: number,
  toIndex: number,
): string[] | null {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    fromIndex >= ids.length ||
    toIndex < 0 ||
    toIndex >= ids.length
  ) {
    return null;
  }
  const next = [...ids];
  const [moved] = next.splice(fromIndex, 1);
  if (moved === undefined) return null;
  next.splice(toIndex, 0, moved);
  return next;
}

export function computeDropTargetIndex(
  pointerY: number,
  rects: readonly ItemVerticalRect[],
  fromIndex: number,
): number {
  if (rects.length === 0) return fromIndex;
  let targetIndex = 0;
  for (let i = 0; i < rects.length; i += 1) {
    if (i === fromIndex) continue;
    const rect = rects[i];
    if (rect && rect.top + rect.height / 2 < pointerY) {
      targetIndex += 1;
    }
  }
  return targetIndex;
}
