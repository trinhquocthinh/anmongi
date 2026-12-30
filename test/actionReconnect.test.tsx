import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useTodayQueueActions } from "../src/features/kitchen-today/application/useTodayQueueActions";
import { useMarkDefrostDone } from "../src/features/kitchen-today/application/useMarkDefrostDone";
import type { KitchenTodayApi } from "../src/features/kitchen-today/application/kitchenTodayPort";
import { usePlannedDishes } from "../src/features/planned-dishes/application/usePlannedDishes";
import type { PlannedDishesApi } from "../src/features/planned-dishes/application/plannedDishesPort";
import { useToggleFavoriteDish } from "../src/features/dish-catalog/application/useToggleFavoriteDish";
import type { DishCatalogApi } from "../src/features/dish-catalog/application/dishCatalogPort";
import { NetworkError } from "../src/shared/api/NetworkError";
import { ApiError } from "../src/shared/api/ApiError";
import { makeDefrostReminder, makeQueue } from "./kitchenTodayTestHelpers";
import { makeDish } from "./plannedDishesTestHelpers";

function useActions(save: () => Promise<never>) {
  const today = useTodayQueueActions(
    { addPlannedDish: save } as unknown as KitchenTodayApi,
    [],
    1,
    false,
  );
  const mark = useMarkDefrostDone(
    { markDefrostDone: save } as unknown as KitchenTodayApi,
    makeDefrostReminder(),
    () => {},
  );
  const planned = usePlannedDishes({
    getQueue: async () => makeQueue(),
    addPlannedDish: save,
  } as unknown as PlannedDishesApi);
  const favorite = useToggleFavoriteDish({
    getProfile: save,
    getDishes: async () => ({ dishes: [] }),
  } as unknown as DishCatalogApi);
  return [
    {
      run: () => today.addSuggestion("dish", "Món"),
      error: today.queueActionError,
    },
    { run: mark.markDefrostDone, error: mark.cardError },
    { run: () => planned.addDish("dish", "Món"), error: planned.bannerError },
    {
      run: () => favorite.toggleFavorite(makeDish(), "household"),
      error: favorite.actionError,
    },
  ] as const;
}

function setup(save: () => Promise<never>) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const hook = renderHook(() => useActions(save), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  return {
    ...hook,
    dispose: () => {
      hook.unmount();
      client.clear();
    },
  };
}

describe("Lỗi thao tác khi kết nối lại", () => {
  for (const index of [0, 1, 2, 3] as const) {
    it.each([0, 503, 409])(
      `thao tác ${index}: chỉ ẩn NetworkError (%s), không gửi lại`,
      async (status) => {
        const network = status === 0;
        const error = network
          ? new NetworkError()
          : new ApiError({
              status,
              code: null,
              message: "Máy chủ bận",
              requestId: null,
            });
        const save = vi.fn(async (): Promise<never> => {
          throw error;
        });
        const hook = setup(save);
        try {
          await act(async () => {
            await hook.result.current[index].run();
          });
          expect(hook.result.current[index].error).toBeTruthy();
          act(() => window.dispatchEvent(new Event("online")));
          expect(Boolean(hook.result.current[index].error)).toBe(!network);
          expect(save).toHaveBeenCalledTimes(1);
        } finally {
          hook.dispose();
        }
      },
    );
  }

  it("lỗi đến sau online vẫn hiện; lệnh đang chạy không bị gửi lại", async () => {
    let reject!: (error: unknown) => void;
    const save = vi.fn(
      () =>
        new Promise<never>((_, fail) => {
          reject = fail;
        }),
    );
    const hook = setup(save);
    try {
      let running!: Promise<void>;
      act(() => {
        running = hook.result.current[0].run();
      });
      act(() => window.dispatchEvent(new Event("online")));
      await act(async () => {
        reject(new NetworkError());
        await running;
      });
      expect(hook.result.current[0].error).toBeTruthy();
      expect(save).toHaveBeenCalledTimes(1);
    } finally {
      hook.dispose();
    }
  });
});
