import { onlineManager } from "@tanstack/react-query";
import { act, cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import {
  buildSwapCandidatesQueryKey,
  PLANNED_DISHES_QUERY_KEY,
  type PlannedDishesApi,
} from "../src/features/planned-dishes/application/plannedDishesPort";
import { ApiError } from "../src/shared/api/ApiError";
import {
  makePlannedDish,
  makeQueue,
  makeSwapCandidates,
} from "./plannedDishesTestHelpers";
import { renderShoppingSwap } from "./shoppingSwapTestHelpers";

const offlineText =
  "Đang mất mạng nên chưa tải được món thay thế. Có mạng lại, danh sách sẽ tự hiện.";
const filterText =
  "Đang mất mạng nên chưa tải được món cho bộ lọc này. Bỏ lọc để xem các món đã tải sẵn.";
const clients: ReturnType<typeof renderShoppingSwap>["client"][] = [];
function setup(
  get?: ReturnType<typeof vi.fn<PlannedDishesApi["getSwapCandidates"]>>,
) {
  const view = renderShoppingSwap(get);
  clients.push(view.client);
  return view;
}
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

it("Đi chợ: tải sẵn khi online, mở bảng lần đầu offline vẫn chọn được món", async () => {
  const user = userEvent.setup();
  const view = setup();
  const key = buildSwapCandidatesQueryKey(view.dish.id, null, false);
  await waitFor(() =>
    expect(view.client.getQueryData(key)).toEqual(makeSwapCandidates()),
  );
  expect(view.api.getSwapCandidates).toHaveBeenCalledWith(
    view.dish.id,
    { includeDisliked: false },
    expect.any(AbortSignal),
  );
  act(() => onlineManager.setOnline(false));
  await user.click(screen.getByRole("button", { name: "Mở đổi món" }));
  await user.click(
    await screen.findByRole("button", { name: "Cá chiên giòn" }),
  );
  expect(
    screen.getByRole("button", { name: "Đổi sang món này" }),
  ).toHaveAttribute("aria-disabled", "false");
  expect(view.api.getSwapCandidates).toHaveBeenCalledTimes(1);
});

it("Đi chợ: chưa tải sẵn thì báo mất mạng thay skeleton, online tự hiện danh sách", async () => {
  onlineManager.setOnline(false);
  const user = userEvent.setup();
  const view = setup();
  await user.click(screen.getByRole("button", { name: "Mở đổi món" }));
  expect(await screen.findByText(offlineText)).toHaveAttribute(
    "role",
    "status",
  );
  expect(
    screen.queryByRole("status", { name: "Đang tải món thay thế" }),
  ).not.toBeInTheDocument();
  expect(view.api.getSwapCandidates).not.toHaveBeenCalled();
  act(() => onlineManager.setOnline(true));
  expect(
    await screen.findByRole("button", { name: "Cá chiên giòn" }),
  ).toBeInTheDocument();
  expect(screen.queryByText(offlineText)).not.toBeInTheDocument();
});

it.each(["Heo", "Hiện món có người không ăn"])(
  "Đi chợ: lọc %s offline chưa có cache, Bỏ lọc trả về món tải sẵn",
  async (filter) => {
    const user = userEvent.setup();
    const view = setup(
      vi.fn(async () => makeSwapCandidates({ hiddenDislikedCount: 1 })),
    );
    await waitFor(() =>
      expect(
        view.client.getQueryData(
          buildSwapCandidatesQueryKey(view.dish.id, null, false),
        ),
      ).toBeDefined(),
    );
    act(() => onlineManager.setOnline(false));
    await user.click(screen.getByRole("button", { name: "Mở đổi món" }));
    await user.click(screen.getByRole("button", { name: filter }));
    expect(await screen.findByText(filterText)).toHaveAttribute(
      "role",
      "status",
    );
    expect(
      screen.queryByRole("status", { name: "Đang tải món thay thế" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bỏ lọc" }));
    expect(
      await screen.findByRole("button", { name: "Cá chiên giòn" }),
    ).toBeInTheDocument();
    expect(view.current.swap.marketGroup).toBeNull();
    expect(view.current.swap.includeDisliked).toBe(false);
    expect(view.api.getSwapCandidates).toHaveBeenCalledTimes(1);
  },
);

it.each([
  "ERR_NOT_FOUND",
  "ERR_PLANNED_DISH_NOT_PLANNED",
  "ERR_INTERNAL",
] as const)(
  "Đi chợ: prefetch lỗi %s khi bảng đóng không hiện thông báo",
  async (code) => {
    const get = vi
      .fn<PlannedDishesApi["getSwapCandidates"]>()
      .mockRejectedValue(
        new ApiError({
          status: 404,
          code,
          message: "Món không còn",
          requestId: null,
        }),
      );
    const view = setup(get);
    await waitFor(() =>
      expect(
        view.client.getQueryState(
          buildSwapCandidatesQueryKey(view.dish.id, null, false),
        )?.status,
      ).toBe("error"),
    );
    expect(view.current.notice).toBeNull();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  },
);

it("Đi chợ: mở bảng trong lượt prefetch rồi target-gone thì báo đúng một lần và đóng bảng", async () => {
  let reject!: (error: unknown) => void;
  const get = vi.fn<PlannedDishesApi["getSwapCandidates"]>(
    () =>
      new Promise((_resolve, fail) => {
        reject = fail;
      }),
  );
  const view = setup(get);
  await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
  const invalidate = vi.spyOn(view.client, "invalidateQueries");
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Mở đổi món" }));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  act(() =>
    reject(
      new ApiError({
        status: 404,
        code: "ERR_NOT_FOUND",
        message: "Món không còn",
        requestId: null,
      }),
    ),
  );
  expect(await screen.findByText("Không tìm thấy.")).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(invalidate).toHaveBeenCalledTimes(1);
  expect(screen.getAllByText("Không tìm thấy.")).toHaveLength(1);
});

it("Đi chợ: cache tải sẵn giữ 24 giờ, không bị thu hồi sau hơn 5 phút", async () => {
  const view = setup();
  const key = buildSwapCandidatesQueryKey(view.dish.id, null, false);
  await waitFor(() => expect(view.client.getQueryData(key)).toBeDefined());
  expect(view.client.getQueryCache().find({ queryKey: key })?.gcTime).toBe(
    24 * 60 * 60 * 1000,
  );
  vi.useFakeTimers();
  view.unmount();
  await vi.advanceTimersByTimeAsync(6 * 60 * 1000);
  expect(view.client.getQueryData(key)).toEqual(makeSwapCandidates());
});

it("Đi chợ: hàng đợi đổi và reconnect chỉ tải mặc định còn thiếu/cũ, không lặp khi render", async () => {
  const view = setup();
  await waitFor(() =>
    expect(view.api.getSwapCandidates).toHaveBeenCalledTimes(1),
  );
  const next = makePlannedDish({ id: "next-dish" });
  act(() =>
    view.client.setQueryData(
      PLANNED_DISHES_QUERY_KEY,
      makeQueue({ items: [view.dish, next] }),
    ),
  );
  await waitFor(() =>
    expect(view.api.getSwapCandidates).toHaveBeenCalledTimes(2),
  );
  expect(view.api.getSwapCandidates).toHaveBeenLastCalledWith(
    next.id,
    { includeDisliked: false },
    expect.any(AbortSignal),
  );
  act(() => onlineManager.setOnline(false));
  act(() => onlineManager.setOnline(true));
  await act(async () => {});
  expect(view.api.getSwapCandidates).toHaveBeenCalledTimes(2);
  act(() =>
    view.client.setQueryData(
      buildSwapCandidatesQueryKey(view.dish.id, null, false),
      makeSwapCandidates(),
      { updatedAt: Date.now() - 60 * 60 * 1000 },
    ),
  );
  act(() => onlineManager.setOnline(false));
  act(() => onlineManager.setOnline(true));
  await waitFor(() =>
    expect(view.api.getSwapCandidates).toHaveBeenCalledTimes(3),
  );
});

it("Đi chợ: lượt tải sẵn từng lỗi target-gone, mở bảng thì tải lại chứ không đóng bằng lỗi cũ", async () => {
  const gone = new ApiError({
    status: 404,
    code: "ERR_NOT_FOUND",
    message: "Món không còn",
    requestId: null,
  });
  const get = vi
    .fn<PlannedDishesApi["getSwapCandidates"]>()
    .mockRejectedValueOnce(gone)
    .mockResolvedValue(makeSwapCandidates());
  const view = setup(get);
  const key = buildSwapCandidatesQueryKey(view.dish.id, null, false);
  await waitFor(() =>
    expect(view.client.getQueryState(key)?.status).toBe("error"),
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Mở đổi món" }));
  expect(
    await screen.findByRole("button", { name: "Cá chiên giòn" }),
  ).toBeInTheDocument();
  expect(view.current.notice).toBeNull();
  expect(get).toHaveBeenCalledTimes(2);
});
