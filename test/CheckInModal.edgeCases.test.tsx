import type { PlannedDishQueueDto } from "@trinhquocthinh/contracts";
import {
  focusManager,
  onlineManager,
  QueryClient,
} from "@tanstack/react-query";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { PLANNED_DISHES_QUERY_KEY } from "../src/features/planned-dishes/application/plannedDishesPort";
import {
  createCheckInFetchMock,
  jsonResponse,
  makeCheckInPreview,
  makeCheckInResponse,
  makeErrorJson,
  makePlannedDish,
  makeQueue,
  PLANNED_ID_1,
  renderCheckInFlow,
} from "./checkInTestHelpers";

const PLANNED_ID_2 = "11111111-1111-4111-8111-111111111102";

afterEach(() => {
  vi.restoreAllMocks();
});

it("rời màn sang /pantry khi POST đang bay: vẫn ở /pantry và cache hàng đợi đã bỏ món", async () => {
  const user = userEvent.setup();
  let resolvePost: ((res: Response) => void) | null = null;
  const dish1 = makePlannedDish({ id: PLANNED_ID_1 });
  const dish2 = makePlannedDish({
    id: PLANNED_ID_2,
    sortOrder: 2,
    dishSnapshot: { ...dish1.dishSnapshot, name: "Canh chua" },
  });
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  queryClient.setQueryData<PlannedDishQueueDto>(
    PLANNED_DISHES_QUERY_KEY,
    makeQueue({ items: [dish1, dish2] }),
  );

  const { router } = renderCheckInFlow(
    createCheckInFetchMock({
      onSubmit: () =>
        new Promise<Response>((resolve) => {
          resolvePost = resolve;
        }),
    }),
    { queryClient },
  );

  await user.click(await screen.findByRole("button", { name: /^Xong/ }));
  await waitFor(() => expect(resolvePost).not.toBeNull());

  await act(async () => {
    await router.navigate("/pantry");
  });
  expect(await screen.findByText("Trang Tủ lạnh")).toBeInTheDocument();

  await act(async () => {
    resolvePost!(jsonResponse(201, makeCheckInResponse()));
  });

  await waitFor(() => {
    const cached = queryClient.getQueryData<PlannedDishQueueDto>(
      PLANNED_DISHES_QUERY_KEY,
    );
    expect(cached?.items.map((item) => item.id)).toEqual([PLANNED_ID_2]);
  });
  expect(router.state.location.pathname).toBe("/pantry");
  expect(screen.getByText("Trang Tủ lạnh")).toBeInTheDocument();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  await act(async () => {
    await router.navigate(-1);
  });
  expect(screen.queryByText("Đã ghi nhận đã nấu")).not.toBeInTheDocument();
});

it("đã có preview mà lần tải lại sau ERR_LOT_ALREADY_CLOSED bị lỗi: giữ danh sách, lựa chọn, cảnh báo và hiện thêm InlineErrorAlert có Thử lại", async () => {
  const user = userEvent.setup();
  let previewCalls = 0;

  renderCheckInFlow(
    createCheckInFetchMock({
      onPreview: () => {
        previewCalls += 1;
        if (previewCalls === 1) {
          return jsonResponse(200, makeCheckInPreview());
        }
        return makeErrorJson(503, "ERR_UNAVAILABLE");
      },
      onSubmit: () => makeErrorJson(409, "ERR_LOT_ALREADY_CLOSED"),
    }),
  );

  const onionGroup = await screen.findByRole("checkbox", {
    name: /Hành lá/,
  });
  await user.click(onionGroup);
  await user.click(screen.getByRole("button", { name: /^Xong/ }));

  await waitFor(() => expect(previewCalls).toBe(2));
  expect(
    await screen.findByRole("button", { name: "Thử lại" }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(/Lô đồ này đã được xác nhận dùng hết/),
  ).toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: /Hành lá/ })).toBeInTheDocument();
  expect(
    screen.getByRole("checkbox", { name: /Hành lá — Đã hết/ }),
  ).toBeChecked();
});

it("sau ERR_LOT_ALREADY_CLOSED: khi GET lần 2 đang treo, Xong và checkbox vẫn bị khóa cho đến khi tải xong", async () => {
  const user = userEvent.setup();
  let previewCalls = 0;
  let resolveRefetch: ((res: Response) => void) | null = null;

  renderCheckInFlow(
    createCheckInFetchMock({
      onPreview: () => {
        previewCalls += 1;
        if (previewCalls === 1) {
          return jsonResponse(200, makeCheckInPreview());
        }
        return new Promise<Response>((resolve) => {
          resolveRefetch = resolve;
        });
      },
      onSubmit: () => makeErrorJson(409, "ERR_LOT_ALREADY_CLOSED"),
    }),
  );

  const submitBtn = await screen.findByRole("button", { name: /^Xong/ });
  await user.click(submitBtn);

  await waitFor(() => expect(resolveRefetch).not.toBeNull());
  expect(submitBtn).toBeDisabled();
  const checkboxes = screen.getAllByRole("checkbox");
  for (const checkbox of checkboxes) {
    expect(checkbox).toBeDisabled();
  }

  await act(async () => {
    resolveRefetch!(jsonResponse(200, makeCheckInPreview()));
  });
  await waitFor(() => expect(submitBtn).toBeEnabled());
});

it("preview không tự tải lại khi focus cửa sổ hoặc khi có mạng trở lại", async () => {
  let previewCalls = 0;
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
      },
    },
  });

  renderCheckInFlow(
    createCheckInFetchMock({
      onPreview: () => {
        previewCalls += 1;
        return jsonResponse(200, makeCheckInPreview());
      },
    }),
    { queryClient },
  );

  await screen.findByRole("heading", {
    level: 2,
    name: "Đã nấu xong Cá kho tộ?",
  });
  expect(previewCalls).toBe(1);

  await act(async () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
  });

  expect(previewCalls).toBe(1);
});

it("chế độ chỉ đọc không gọi GET preview, ẩn nút Xong và hiện thông báo chờ xóa", () => {
  let previewCalls = 0;
  renderCheckInFlow(
    createCheckInFetchMock({
      onPreview: () => {
        previewCalls += 1;
        return jsonResponse(200, makeCheckInPreview());
      },
    }),
    { isReadOnly: true, plannedDishId: PLANNED_ID_1 },
  );

  expect(previewCalls).toBe(0);
  expect(
    screen.queryByRole("button", { name: /^Xong/ }),
  ).not.toBeInTheDocument();
  expect(screen.getByText(/chờ xóa/i)).toBeInTheDocument();
});

it("Để sau đóng dialog mà không POST", async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn(() => jsonResponse(201, makeCheckInResponse()));
  const { router } = renderCheckInFlow(createCheckInFetchMock({ onSubmit }));
  await user.click(await screen.findByRole("button", { name: "Để sau" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/today-host");
});

it("Đặt lại tất cả Còn đưa mọi lô về Còn và gửi danh sách hết rỗng", async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn(() => jsonResponse(201, makeCheckInResponse()));
  renderCheckInFlow(createCheckInFetchMock({ onSubmit }));
  const checkboxes = await screen.findAllByRole("checkbox");
  for (const checkbox of checkboxes) await user.click(checkbox);
  expect(
    screen.getByRole("button", { name: "Xong · Đóng 2 lô đã hết" }),
  ).toBeEnabled();
  await user.click(screen.getByRole("button", { name: "Đặt lại tất cả Còn" }));
  for (const checkbox of checkboxes) expect(checkbox).not.toBeChecked();
  expect(
    screen.getByRole("button", { name: "Đặt lại tất cả Còn" }),
  ).toBeDisabled();
  await user.click(
    screen.getByRole("button", { name: "Xong (mọi thứ vẫn còn)" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
    expect.any(String),
    expect.objectContaining({ usedUpLotIds: [] }),
  );
});
