import { describe, expect, it } from "vitest";
import {
  computeDropTargetIndex,
  moveItemByStep,
  moveItemToIndex,
} from "./plannedDishReorder";

describe("plannedDishReorder", () => {
  it("đổi vị trí phần tử lên hoặc xuống một bước và trả null nếu vượt biên", () => {
    const ids = ["a", "b", "c"];
    expect(moveItemByStep(ids, 0, -1)).toBeNull();
    expect(moveItemByStep(ids, 2, 1)).toBeNull();
    expect(moveItemByStep(ids, 1, -1)).toEqual(["b", "a", "c"]);
    expect(moveItemByStep(ids, 1, 1)).toEqual(["a", "c", "b"]);
  });

  it("chuyển phần tử tới vị trí đích bất kỳ và trả null nếu giữ nguyên hoặc sai chỉ số", () => {
    const ids = ["a", "b", "c", "d"];
    expect(moveItemToIndex(ids, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(moveItemToIndex(ids, 3, 1)).toEqual(["a", "d", "b", "c"]);
    expect(moveItemToIndex(ids, 1, 1)).toBeNull();
    expect(moveItemToIndex(ids, -1, 2)).toBeNull();
    expect(moveItemToIndex(ids, 0, 5)).toBeNull();
  });

  it("tính đúng vị trí thả theo tọa độ con trỏ cho mọi hướng kéo và khi nhích trong chính dòng đó", () => {
    const rects = [
      { top: 0, height: 60 },
      { top: 70, height: 60 },
      { top: 140, height: 60 },
    ];
    // Kéo xuống 1 bậc và xuống cuối
    expect(computeDropTargetIndex(110, rects, 0)).toBe(1);
    expect(computeDropTargetIndex(180, rects, 0)).toBe(2);
    // Kéo lên 1 bậc và lên đầu
    expect(computeDropTargetIndex(90, rects, 2)).toBe(1);
    expect(computeDropTargetIndex(10, rects, 2)).toBe(0);
    // Nhích trong chính dòng đang kéo (đầu, giữa, cuối) không đổi vị trí
    expect(computeDropTargetIndex(45, rects, 0)).toBe(0);
    expect(computeDropTargetIndex(115, rects, 1)).toBe(1);
    expect(computeDropTargetIndex(155, rects, 2)).toBe(2);
    expect(computeDropTargetIndex(150, [], 1)).toBe(1);
  });
});
