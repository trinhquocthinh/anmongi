import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  makePlannedDish,
  makeQueue,
} from "../../../../test/plannedDishesTestHelpers";
import type { PlannedDishesApi } from "./plannedDishesPort";
import { usePlannedDishes } from "./usePlannedDishes";

function makeNetworkError(message: string): Error {
  const error = new Error(message);
  error.name = "NetworkError";
  return error;
}

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

function createApiStub(
  addPlannedDish: PlannedDishesApi["addPlannedDish"],
): PlannedDishesApi {
  return {
    getQueue: vi.fn().mockResolvedValue(makeQueue()),
    getSuggestions: vi.fn().mockResolvedValue({
      items: [],
      hiddenDislikedCount: 0,
      disclaimerText: "",
    }),
    getSwapCandidates: vi.fn().mockResolvedValue({
      items: [],
      hiddenDislikedCount: 0,
    }),
    addPlannedDish,
    patchPlannedDish: vi.fn(),
    reorderPlannedDishes: vi.fn(),
    removePlannedDish: vi.fn(),
    swapPlannedDish: vi.fn(),
  };
}

describe("usePlannedDishes.addDish — giữ clientCommandId khi thử lại sau lỗi mạng", () => {
  it("dùng lại đúng clientCommandId khi bấm lại cùng món sau lỗi mạng, sinh mã mới cho món khác và sau khi thành công", async () => {
    const sentCommandIds: Array<{ dishId: string; clientCommandId: string }> =
      [];
    const addPlannedDish = vi
      .fn<PlannedDishesApi["addPlannedDish"]>()
      .mockImplementation(async (body) => {
        sentCommandIds.push({
          dishId: body.dishId,
          clientCommandId: body.clientCommandId,
        });
        if (sentCommandIds.length === 1 || sentCommandIds.length === 3) {
          throw makeNetworkError("Mất kết nối");
        }
        return makePlannedDish({ dishId: body.dishId });
      });

    const api = createApiStub(addPlannedDish);
    const { result } = renderHook(() => usePlannedDishes(api), {
      wrapper: createWrapper(),
    });

    // Lần 1: lỗi mạng -> giữ lại clientCommandId của món A
    await act(async () => {
      await result.current.addDish("dish_a", "Cá kho tộ");
    });
    // Lần 2: bấm lại đúng món A -> dùng lại đúng mã cũ và thành công
    await act(async () => {
      await result.current.addDish("dish_a", "Cá kho tộ");
    });
    // Lần 3: bấm thêm món A lần nữa sau khi đã thành công -> mã mới (và lỗi mạng)
    await act(async () => {
      await result.current.addDish("dish_a", "Cá kho tộ");
    });
    // Lần 4: chuyển sang bấm món B khác -> sinh mã mới
    await act(async () => {
      await result.current.addDish("dish_b", "Thịt kho trứng");
    });

    expect(sentCommandIds).toHaveLength(4);
    expect(sentCommandIds[1]!.clientCommandId).toBe(
      sentCommandIds[0]!.clientCommandId,
    );
    expect(sentCommandIds[2]!.clientCommandId).not.toBe(
      sentCommandIds[0]!.clientCommandId,
    );
    expect(sentCommandIds[3]!.clientCommandId).not.toBe(
      sentCommandIds[2]!.clientCommandId,
    );
  });
});
