import { StrictMode } from "react";
import { act, renderHook } from "@testing-library/react";
import type { SupplyNeedDto } from "@trinhquocthinh/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearPendingPrefill,
  setPendingPrefill,
} from "../../../shared/utils/prefill/prefillHolder";
import { usePrefillDraft } from "./usePrefillDraft";

const SAVED_ITEM: SupplyNeedDto = {
  id: "44444444-4444-4444-8444-444444444444",
  label: "Hạt cá hồi",
  normalizedKey: "hạt cá hồi",
  ingredientId: null,
  aisle: "OTHER",
  status: "OPEN",
  sourceRefs: [{ kind: "PREFILL_DRAFT" }],
  totalServingsForMain: null,
  pantryStockBadge: "NONE",
  hasUseSoonLot: false,
  storedLotId: null,
  isStorableCategory: false,
  defaultCategoryCode: null,
  defaultStorageZone: null,
  defaultLotSize: null,
};

describe("usePrefillDraft", () => {
  afterEach(() => {
    clearPendingPrefill();
    window.history.replaceState(null, "", "/");
    vi.restoreAllMocks();
  });

  it("[TC-085] đọc prefillText sạch, dọn URL ngay, không tự POST và chỉ lưu khi bấm Lưu", async () => {
    window.history.replaceState(
      null,
      "",
      "/shopping-list?prefillText=H%E1%BA%A1t%0Ac%C3%A1%20%20h%E1%BB%93i&foo=bar",
    );
    const saveItem = vi.fn().mockResolvedValue(SAVED_ITEM);

    const { result } = renderHook(() =>
      usePrefillDraft({
        search: window.location.search,
        saveItem,
      }),
    );

    expect(result.current.draftText).toBe("Hạt cá hồi");
    expect(saveItem).not.toHaveBeenCalled();
    expect(window.location.search).not.toContain("prefillText");
    expect(window.history.state).toBeNull();

    await act(async () => {
      const saved = await result.current.saveDraft();
      expect(saved).toEqual(SAVED_ITEM);
    });

    expect(saveItem).toHaveBeenCalledTimes(1);
    expect(saveItem).toHaveBeenCalledWith({
      label: "Hạt cá hồi",
      aisle: "OTHER",
      sourceKind: "PREFILL_DRAFT",
    });
    expect(result.current.draftText).toBeNull();
  });

  it("giữ nháp RAM qua mount lại cho tới khi bỏ nháp", () => {
    setPendingPrefill("Hạt\ncá  hồi");
    const saveItem = vi.fn().mockResolvedValue(SAVED_ITEM);

    const first = renderHook(() =>
      usePrefillDraft({
        search: "",
        saveItem,
      }),
    );
    expect(first.result.current.draftText).toBe("Hạt cá hồi");
    expect(saveItem).not.toHaveBeenCalled();
    first.unmount();

    const again = renderHook(() => usePrefillDraft({ search: "", saveItem }));
    expect(again.result.current.draftText).toBe("Hạt cá hồi");
    act(() => again.result.current.dismissDraft());
    again.unmount();

    const second = renderHook(() =>
      usePrefillDraft({
        search: "",
        saveItem,
      }),
    );
    expect(second.result.current.draftText).toBeNull();
  });
  it("không nạp lại khi remount và giữ các tham số không liên quan", () => {
    window.history.replaceState(
      {
        usr: { from: "/shopping-list?prefillText=secret&foo=bar" },
        key: "keep",
      },
      "",
      "/shopping-list?prefillText=ca&foo=bar",
    );
    const saveItem = vi.fn();
    const first = renderHook(() =>
      usePrefillDraft({ search: window.location.search, saveItem }),
    );
    expect(first.result.current.draftText).toBe("ca");
    expect(window.location.search).toBe("?foo=bar");
    expect(JSON.stringify(window.history.state)).not.toContain("prefillText");
    expect(window.history.state.key).toBe("keep");
    act(() => first.result.current.dismissDraft());
    first.unmount();
    const second = renderHook(() =>
      usePrefillDraft({ search: window.location.search, saveItem }),
    );
    expect(second.result.current.draftText).toBeNull();
    expect(saveItem).not.toHaveBeenCalled();
  });

  it("giữ nháp RAM trong StrictMode, bỏ nháp không gửi API", () => {
    setPendingPrefill("cá hồi");
    const saveItem = vi.fn();
    const hook = renderHook(() => usePrefillDraft({ search: "", saveItem }), {
      wrapper: StrictMode,
    });
    expect(hook.result.current.draftText).toBe("cá hồi");
    act(() => hook.result.current.dismissDraft());
    expect(hook.result.current.draftText).toBeNull();
    expect(saveItem).not.toHaveBeenCalled();
  });

  it("giữ nháp sau lưu lỗi và khóa lưu khi chỉ đọc", async () => {
    setPendingPrefill("a".repeat(250));
    const saveItem = vi.fn().mockResolvedValue(null);
    const { result, rerender } = renderHook(
      ({ isReadOnly }) => usePrefillDraft({ search: "", saveItem, isReadOnly }),
      { initialProps: { isReadOnly: true } },
    );
    expect(result.current.draftText).toHaveLength(200);
    await act(async () => {
      await result.current.saveDraft();
    });
    expect(saveItem).not.toHaveBeenCalled();
    rerender({ isReadOnly: false });
    await act(async () => {
      await result.current.saveDraft();
    });
    expect(result.current.draftText).toHaveLength(200);
  });
});
