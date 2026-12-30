import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useMarketSwap } from "../src/features/planned-dishes/application/useMarketSwap";
import type { PlannedDishesApi } from "../src/features/planned-dishes/application/plannedDishesPort";
import { NetworkError } from "../src/shared/api/NetworkError";
import { ApiError } from "../src/shared/api/ApiError";
import {
  makePlannedDish,
  makeSuggestionItem,
  makeSwapCandidates,
} from "./plannedDishesTestHelpers";

it.each([true, false])(
  "đổi món: chỉ ẩn NetworkError (%s), không gửi lại và giữ lựa chọn",
  async (network) => {
    const error = network
      ? new NetworkError()
      : new ApiError({
          status: 503,
          code: null,
          message: "Máy chủ bận",
          requestId: null,
        });
    const save = vi.fn(async () => {
      throw error;
    });
    const item = makeSuggestionItem();
    const api = {
      getSwapCandidates: async () => makeSwapCandidates({ items: [item] }),
      swapPlannedDish: save,
    } as unknown as PlannedDishesApi;
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const callbacks = {
      onSwapSuccess: vi.fn(),
      onSwapConflict: vi.fn(),
      onTargetGone: vi.fn(),
    };
    const hook = renderHook(() => useMarketSwap(api, callbacks), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    try {
      act(() => hook.result.current.openSwap(makePlannedDish()));
      await waitFor(() => expect(hook.result.current.items).toHaveLength(1));
      act(() => hook.result.current.selectDish(item));
      await act(async () => {
        await hook.result.current.confirmSwap();
      });
      expect(hook.result.current.swapError).toBeTruthy();
      act(() => window.dispatchEvent(new Event("online")));
      expect(Boolean(hook.result.current.swapError)).toBe(!network);
      expect(hook.result.current.selectedDishId).toBe(item.dish.id);
      expect(hook.result.current.target).not.toBeNull();
      expect(save).toHaveBeenCalledTimes(1);
      expect(callbacks.onSwapConflict).not.toHaveBeenCalled();
    } finally {
      hook.unmount();
      client.clear();
    }
  },
);
