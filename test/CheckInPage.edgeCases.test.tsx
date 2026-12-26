import type { PlannedDishQueueDto } from "@trinhquocthinh/contracts";
import {
  focusManager,
  onlineManager,
  QueryClient,
} from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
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

describe("CheckInPage — edge cases vòng review 1", () => {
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

    await user.click(await screen.findByRole("button", { name: "Xong" }));
    await waitFor(() => expect(resolvePost).not.toBeNull());

    await act(async () => {
      await router.navigate("/pantry");
    });
    expect(await screen.findByText("Trang Bếp nhà")).toBeInTheDocument();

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

    const onionGroup = await screen.findByRole("radiogroup", {
      name: /Hành lá/,
    });
    await user.click(within(onionGroup).getByRole("radio", { name: /Hết/ }));
    await user.click(screen.getByRole("button", { name: "Xong" }));

    await waitFor(() => expect(previewCalls).toBe(2));
    expect(
      await screen.findByRole("button", { name: "Thử lại" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Lô đồ này đã được xác nhận dùng hết/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radiogroup", { name: /Hành lá/ }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("radiogroup", { name: /Hành lá/ })).getByRole(
        "radio",
        { name: /Hết/ },
      ),
    ).toBeChecked();
  });

  it("sau ERR_LOT_ALREADY_CLOSED: khi GET lần 2 đang treo, Xong và radio vẫn bị khóa cho đến khi tải xong", async () => {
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

    const submitBtn = await screen.findByRole("button", { name: "Xong" });
    await user.click(submitBtn);

    await waitFor(() => expect(resolveRefetch).not.toBeNull());
    expect(submitBtn).toBeDisabled();
    const radios = screen.getAllByRole("radio");
    for (const radio of radios) {
      expect(radio).toBeDisabled();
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
});
