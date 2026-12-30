import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { makePlannedDish } from "../../../../test/plannedDishesTestHelpers";
import type { KitchenTodayApi } from "./kitchenTodayPort";
import { useTodayQueueActions } from "./useTodayQueueActions";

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

function createTodayApiStub(
  addPlannedDish: KitchenTodayApi["addPlannedDish"],
): KitchenTodayApi {
  return {
    getDefrostReminder: vi.fn(),
    markDefrostDone: vi.fn(),
    getQueue: vi.fn(),
    getUseSoon: vi.fn(),
    getPantryLots: vi.fn(),
    getSuggestions: vi.fn(),
    reorderPlannedDishes: vi.fn(),
    addPlannedDish,
  };
}

describe("useTodayQueueActions.addSuggestion — giữ clientCommandId khi lỗi mạng", () => {
  it("dùng lại mã khi bấm lại cùng món sau lỗi mạng, đổi mã khi chọn món khác hoặc sau khi thành công", async () => {
    const sent: Array<{ dishId: string; clientCommandId: string }> = [];
    const addPlannedDish = vi
      .fn<KitchenTodayApi["addPlannedDish"]>()
      .mockImplementation(async (body) => {
        sent.push({
          dishId: body.dishId,
          clientCommandId: body.clientCommandId,
        });
        if (sent.length === 1 || sent.length === 3) {
          throw makeNetworkError("Mất mạng");
        }
        return makePlannedDish({ dishId: body.dishId });
      });

    const api = createTodayApiStub(addPlannedDish);
    const { result } = renderHook(
      () => useTodayQueueActions(api, [], 1, false),
      { wrapper: createWrapper() },
    );

    await act(async () => {
      await result.current.addSuggestion("dish_a", "Cá kho tộ");
    });
    await act(async () => {
      await result.current.addSuggestion("dish_a", "Cá kho tộ");
    });
    await act(async () => {
      await result.current.addSuggestion("dish_a", "Cá kho tộ");
    });
    await act(async () => {
      await result.current.addSuggestion("dish_b", "Thịt kho trứng");
    });

    expect(sent).toHaveLength(4);
    expect(sent[1]!.clientCommandId).toBe(sent[0]!.clientCommandId);
    expect(sent[2]!.clientCommandId).not.toBe(sent[0]!.clientCommandId);
    expect(sent[3]!.clientCommandId).not.toBe(sent[2]!.clientCommandId);
  });

  it("bỏ mã cũ khi món đó đã xuất hiện trong items", async () => {
    const sent: Array<{ dishId: string; clientCommandId: string }> = [];
    const addPlannedDish = vi
      .fn<KitchenTodayApi["addPlannedDish"]>()
      .mockImplementation(async (body) => {
        sent.push({
          dishId: body.dishId,
          clientCommandId: body.clientCommandId,
        });
        if (sent.length === 1) throw makeNetworkError("Mất mạng");
        return makePlannedDish({ dishId: body.dishId });
      });

    const api = createTodayApiStub(addPlannedDish);
    const { result, rerender } = renderHook(
      ({ items }) => useTodayQueueActions(api, items, 1, false),
      {
        wrapper: createWrapper(),
        initialProps: { items: [] as ReturnType<typeof makePlannedDish>[] },
      },
    );

    await act(async () => {
      await result.current.addSuggestion("dish_a", "Cá kho tộ");
    });
    // Món A đã có trong hàng đợi sau lần đồng bộ lại
    rerender({ items: [makePlannedDish({ dishId: "dish_a" })] });
    await act(async () => {
      await result.current.addSuggestion("dish_a", "Cá kho tộ");
    });

    expect(sent).toHaveLength(2);
    expect(sent[1]!.clientCommandId).not.toBe(sent[0]!.clientCommandId);
  });
});
