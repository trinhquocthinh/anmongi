import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { usePlannedDishes } from "../src/features/planned-dishes/application/usePlannedDishes";
import type { PlannedDishesApi } from "../src/features/planned-dishes/application/plannedDishesPort";
import { ApiError } from "../src/shared/api/ApiError";
import { makePlannedDish, makeQueue } from "./plannedDishesTestHelpers";

it("online giữ hộp xung đột và không gửi lại lệnh sửa số phần", async () => {
  const item = makePlannedDish();
  const patch = vi.fn(async () => {
    throw new ApiError({
      status: 409,
      code: "ERR_STALE_PLANNED_DISH_VERSION",
      message: "Đã thay đổi",
      requestId: null,
      details: { currentPlannedDish: { id: item.id, version: 4, servings: 5 } },
    });
  });
  const api = {
    getQueue: async () => makeQueue({ items: [item] }),
    patchPlannedDish: patch,
  } as unknown as PlannedDishesApi;
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const hook = renderHook(() => usePlannedDishes(api), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  try {
    await act(async () => {
      await hook.result.current.updateServings(item, 3);
    });
    const conflict = hook.result.current.conflict;
    expect(conflict).not.toBeNull();
    act(() => window.dispatchEvent(new Event("online")));
    expect(hook.result.current.conflict).toBe(conflict);
    expect(patch).toHaveBeenCalledTimes(1);
  } finally {
    hook.unmount();
    client.clear();
  }
});
