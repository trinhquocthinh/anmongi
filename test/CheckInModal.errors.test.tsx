import { QueryClient } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import {
  createCheckInFetchMock,
  jsonResponse,
  LOT_ID_2,
  makeCheckInPreview,
  makeCheckInResponse,
  makeErrorJson,
  makePlannedDish,
  PLANNED_ID_1,
  renderCheckInFlow,
  TEST_REQUEST_ID,
} from "./checkInTestHelpers";

function staleVersionResponse() {
  return jsonResponse(409, {
    error: {
      code: "ERR_STALE_PLANNED_DISH_VERSION",
      message: "Stale",
      requestId: TEST_REQUEST_ID,
      details: {
        currentPlannedDish: {
          id: PLANNED_ID_1,
          version: 2,
          servings: 5,
          dishSnapshot: {
            ...makePlannedDish().dishSnapshot,
            name: "Cá kho tiêu",
          },
        },
      },
    },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

it("ERR_LOT_ALREADY_CLOSED: hiện alert, tải lại preview, giữ lựa chọn lô còn lại và ở lại màn", async () => {
  const user = userEvent.setup();
  let previewCalls = 0;
  renderCheckInFlow(
    createCheckInFetchMock({
      onPreview: () => {
        previewCalls += 1;
        const preview = makeCheckInPreview();
        if (previewCalls > 1)
          preview.matchedOpenLots = preview.matchedOpenLots.filter(
            ({ lot }) => lot.id === LOT_ID_2,
          );
        return jsonResponse(200, preview);
      },
      onSubmit: () => makeErrorJson(409, "ERR_LOT_ALREADY_CLOSED"),
    }),
  );

  const fishGroup = await screen.findByRole("checkbox", { name: /Cá lóc/ });
  const onionGroup = screen.getByRole("checkbox", { name: /Hành lá/ });
  await user.click(fishGroup);
  await user.click(onionGroup);
  await user.click(screen.getByRole("button", { name: /^Xong/ }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    /Lô đồ này đã được xác nhận dùng hết/,
  );
  await waitFor(() => expect(previewCalls).toBe(2));
  expect(
    screen.queryByRole("checkbox", { name: /Cá lóc/ }),
  ).not.toBeInTheDocument();
  const updatedOnion = screen.getByRole("checkbox", { name: /Hành lá/ });
  expect(updatedOnion).toBeChecked();
});

it.each([
  ["ERR_PLANNED_DISH_ALREADY_COOKED", /đã được xác nhận nấu xong/],
  ["ERR_PLANNED_DISH_NOT_PLANNED", /không còn ở trạng thái đang chờ nấu/],
] as const)(
  "%s từ POST đóng dialog kèm thông báo lỗi",
  async (code, expectedMsg) => {
    const user = userEvent.setup();
    const { router } = renderCheckInFlow(
      createCheckInFetchMock({
        onSubmit: () => makeErrorJson(409, code),
      }),
    );

    await user.click(await screen.findByRole("button", { name: /^Xong/ }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(router.state.location.pathname).toBe("/today-host");
    expect(await screen.findByRole("alert")).toHaveTextContent(expectedMsg);
  },
);

it.each([
  ["ERR_PLANNED_DISH_ALREADY_COOKED", /đã được xác nhận nấu xong/],
  ["ERR_PLANNED_DISH_NOT_PLANNED", /không còn ở trạng thái đang chờ nấu/],
] as const)(
  "%s từ GET preview không tự retry và đóng dialog kèm thông báo lỗi",
  async (code, expectedMsg) => {
    let previewCalls = 0;
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: 2, retryDelay: 1 } },
    });
    const { router } = renderCheckInFlow(
      createCheckInFetchMock({
        onPreview: () => {
          previewCalls += 1;
          return makeErrorJson(409, code);
        },
      }),
      { queryClient },
    );

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(previewCalls).toBe(1);
    expect(router.state.location.pathname).toBe("/today-host");
    expect(await screen.findByRole("alert")).toHaveTextContent(expectedMsg);
  },
);

it("ERR_STALE_PLANNED_DISH_VERSION có details: hiện hộp so sánh, khóa Xong, Xem bản mới nhất tải lại và giữ lựa chọn", async () => {
  const user = userEvent.setup();
  let previewCalls = 0;
  let submitCalls = 0;
  renderCheckInFlow(
    createCheckInFetchMock({
      onPreview: () => {
        previewCalls += 1;
        return jsonResponse(
          200,
          makeCheckInPreview({
            plannedDish:
              previewCalls === 1
                ? { version: 1, servings: 3 }
                : { version: 2, servings: 5 },
          }),
        );
      },
      onSubmit: () => {
        submitCalls += 1;
        return staleVersionResponse();
      },
    }),
  );

  const onionGroup = await screen.findByRole("checkbox", {
    name: /Hành lá/,
  });
  await user.click(onionGroup);
  await user.click(screen.getByRole("button", { name: /^Xong/ }));

  expect(await screen.findByText(/Cá kho tiêu/)).toBeInTheDocument();
  expect(screen.getByText("Đang xem: Cá kho tộ · 3 phần")).toBeInTheDocument();
  expect(
    screen.getByText("Bản mới nhất: Cá kho tiêu · 5 phần"),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Xong/ })).toBeDisabled();

  await user.click(screen.getByRole("button", { name: "Xem bản mới nhất" }));
  await waitFor(() => expect(previewCalls).toBe(2));
  expect(submitCalls).toBe(1);
  expect(screen.getByRole("button", { name: /^Xong/ })).toBeEnabled();
  expect(
    screen.getByRole("checkbox", { name: /Hành lá — Đã hết/ }),
  ).toBeChecked();
});

it("ERR_STALE_PLANNED_DISH_VERSION details không parse được vẫn hiện lỗi và nút tải lại", async () => {
  const user = userEvent.setup();
  let previewCalls = 0;
  renderCheckInFlow(
    createCheckInFetchMock({
      onPreview: () => {
        previewCalls += 1;
        return jsonResponse(200, makeCheckInPreview());
      },
      onSubmit: () =>
        jsonResponse(409, {
          error: {
            code: "ERR_STALE_PLANNED_DISH_VERSION",
            message: "Stale",
            requestId: TEST_REQUEST_ID,
            details: { unexpected: true },
          },
        }),
    }),
  );

  await user.click(await screen.findByRole("button", { name: /^Xong/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /vừa được cập nhật trên thiết bị khác/,
  );
  await user.click(
    screen.getByRole("button", { name: /Xem bản mới nhất|Tải lại/ }),
  );
  await waitFor(() => expect(previewCalls).toBe(2));
});

it("lỗi mạng gửi lại cùng clientCommandId; đổi lựa chọn sinh mã mới; bấm đúp chỉ gửi 1 POST", async () => {
  const user = userEvent.setup();
  const sentIds: string[] = [];
  let attempt = 0;
  let resolveSlow: ((res: Response) => void) | null = null;

  renderCheckInFlow(
    createCheckInFetchMock({
      onSubmit: (_url, body) => {
        attempt += 1;
        sentIds.push(String(body.clientCommandId));
        if (attempt <= 2) {
          return Promise.reject(new TypeError("Failed to fetch"));
        }
        if (attempt === 3) {
          return new Promise<Response>((resolve) => {
            resolveSlow = resolve;
          });
        }
        return jsonResponse(201, makeCheckInResponse());
      },
    }),
  );

  const submitBtn = await screen.findByRole("button", { name: /^Xong/ });
  await user.click(submitBtn);
  expect(await screen.findByRole("alert")).toHaveTextContent(/mất kết nối/i);

  await user.click(submitBtn);
  await waitFor(() => expect(sentIds).toHaveLength(2));
  expect(sentIds[0]).toBe(sentIds[1]);

  const fishGroup = screen.getByRole("checkbox", { name: /Cá lóc/ });
  await user.click(fishGroup);

  await user.dblClick(submitBtn);
  await waitFor(() => expect(sentIds).toHaveLength(3));
  expect(sentIds[2]).not.toBe(sentIds[1]);
  expect(submitBtn).toBeDisabled();

  resolveSlow!(jsonResponse(201, makeCheckInResponse()));
  await waitFor(() => expect(sentIds).toHaveLength(3));
});

it("POST đang bay khóa Để sau và Escape không đóng dialog", async () => {
  const user = userEvent.setup();
  let resolvePost!: (response: Response) => void;
  const onSubmit = vi.fn(
    () =>
      new Promise<Response>((resolve) => {
        resolvePost = resolve;
      }),
  );
  renderCheckInFlow(createCheckInFetchMock({ onSubmit }));
  await user.click(
    await screen.findByRole("button", { name: "Xong (mọi thứ vẫn còn)" }),
  );
  expect(screen.getByRole("button", { name: "Để sau" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Để sau" }));
  await user.keyboard("{Escape}");
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(onSubmit).toHaveBeenCalledTimes(1);
  resolvePost(jsonResponse(201, makeCheckInResponse()));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
});
