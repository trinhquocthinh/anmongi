import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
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
  getQueue: PlannedDishesApi["getQueue"] = vi
    .fn()
    .mockResolvedValue(makeQueue()),
): PlannedDishesApi {
  return {
    getQueue,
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

const EMPTY_QUEUE = makeQueue({ items: [] });
const QUEUE_WITH_DISH_A = makeQueue({
  items: [makePlannedDish({ dishId: "dish_a" })],
});

function renderFailingAdd(getQueue: PlannedDishesApi["getQueue"]) {
  const addPlannedDish = vi
    .fn<PlannedDishesApi["addPlannedDish"]>()
    .mockRejectedValue(makeNetworkError("Mất kết nối"));
  const api = createApiStub(addPlannedDish, getQueue);
  const { result } = renderHook(() => usePlannedDishes(api), {
    wrapper: createWrapper(),
  });
  const addDishA = () =>
    act(async () => {
      await result.current.addDish("dish_a", "Cá kho tộ");
    });
  return { result, addDishA, addPlannedDish };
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

  it("xóa câu báo lỗi và hiện trạng thái đã thêm khi lỗi mạng nhưng danh sách tải lại đã có món, và sinh mã mới khi bấm thêm lại", async () => {
    const getQueue = vi
      .fn<PlannedDishesApi["getQueue"]>()
      .mockResolvedValue(QUEUE_WITH_DISH_A)
      .mockResolvedValueOnce(EMPTY_QUEUE);
    const { result, addDishA, addPlannedDish } = renderFailingAdd(getQueue);
    await waitFor(() => expect(result.current.queue).not.toBeNull());

    await addDishA();

    await waitFor(() => expect(result.current.queue?.items).toHaveLength(1));
    expect(result.current.bannerError).toBeNull();
    expect(result.current.canRetryBanner).toBe(false);
    expect(result.current.status?.text).toBe(
      "Đã thêm Cá kho tộ vào Món sắp nấu",
    );

    await addDishA();
    const sentIds = addPlannedDish.mock.calls.map(
      ([body]) => body.clientCommandId,
    );
    expect(sentIds).toHaveLength(2);
    expect(sentIds[1]).not.toBe(sentIds[0]);
  });

  it.each([
    ["vẫn chưa có món", EMPTY_QUEUE],
    ["vẫn chỉ có 1 bản đã có sẵn từ trước", QUEUE_WITH_DISH_A],
  ])(
    "giữ câu báo lỗi và nút Thử lại khi lỗi mạng và danh sách tải lại %s",
    async (_label, queue) => {
      const getQueue = vi
        .fn<PlannedDishesApi["getQueue"]>()
        .mockResolvedValue(queue);
      const { result, addDishA } = renderFailingAdd(getQueue);
      await waitFor(() => expect(result.current.queue).not.toBeNull());

      await addDishA();

      await waitFor(() => expect(getQueue).toHaveBeenCalledTimes(2));
      expect(result.current.bannerError).toBeTruthy();
      expect(result.current.canRetryBanner).toBe(true);
      expect(result.current.status).toBeNull();
    },
  );

  it("giữ câu báo lỗi khi bấm thêm lúc danh sách chưa tải xong, dù danh sách tải về đã có sẵn món đó", async () => {
    let resolveQueue: (queue: typeof EMPTY_QUEUE) => void = () => {};
    const { result, addDishA } = renderFailingAdd(
      () =>
        new Promise((resolve) => {
          resolveQueue = resolve;
        }),
    );

    await addDishA();
    resolveQueue(QUEUE_WITH_DISH_A);

    await waitFor(() => expect(result.current.queue?.items).toHaveLength(1));
    expect(result.current.bannerError).toBeTruthy();
    expect(result.current.status).toBeNull();
  });
});
