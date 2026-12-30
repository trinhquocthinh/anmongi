import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeCheckInPreview } from "./checkInTestHelpers";
import ui from "../src/shared/styles/kitchenUi.module.css";
import {
  createTodayFetchMock,
  jsonResponse,
  makeDefrostReminder,
  makeErrorJson,
  makePlannedDish,
  makeQueue,
  makeTestLot,
  PLANNED_ID_1,
  renderKitchenTodayPage,
} from "./kitchenTodayTestHelpers";

const PLANNED_ID_2 = "11111111-1111-4111-8111-111111111102";

describe("KitchenTodayPage — hiển thị, trạng thái rỗng, tải, lỗi và chỉ đọc", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("hiện lời chào, thẻ rã đông, món kế tiếp (theo sortOrder nhỏ nhất), dải cần dùng sớm (+N lô khác sang /pantry) và tối đa một nút chính", async () => {
    const user = userEvent.setup();
    const calledUrls: string[] = [];
    const dish2 = makePlannedDish({
      id: PLANNED_ID_2,
      sortOrder: 2,
      dishSnapshot: { ...makePlannedDish().dishSnapshot, name: "Canh chua" },
    });
    const dish1 = makePlannedDish({
      id: PLANNED_ID_1,
      sortOrder: 1,
      dishSnapshot: { ...makePlannedDish().dishSnapshot, name: "Cá kho tộ" },
    });

    const fetchMock = vi.fn<typeof fetch>((input, init) => {
      calledUrls.push(typeof input === "string" ? input : input.toString());
      return createTodayFetchMock({
        onUnexpected: (url) => {
          expect(url).toBe(
            `/api/v1/kitchen/planned-dishes/${PLANNED_ID_1}/check-in-preview`,
          );
          return jsonResponse(200, makeCheckInPreview());
        },
        onReminder: () =>
          jsonResponse(200, { reminder: makeDefrostReminder() }),
        onQueue: () => jsonResponse(200, makeQueue({ items: [dish2, dish1] })),
        onUseSoon: () =>
          jsonResponse(200, {
            items: [makeTestLot({ label: "Thịt ba chỉ" })],
            overflowCount: 3,
          }),
      })(input, init);
    });

    const { router } = renderKitchenTodayPage(fetchMock);

    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Cá kho tộ",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Lấy Cá lóc từ Ngăn đông sang Ngăn mát trước bữa ăn"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    expect(screen.getByText(/^Chào buổi /)).toBeInTheDocument();
    expect(screen.getByText("2 / 7 món")).toBeInTheDocument();
    expect(screen.getByText("2. Canh chua")).toBeInTheDocument();

    const checkInLink = screen.getByRole("button", { name: "Check-in đã nấu" });
    expect(checkInLink).toHaveClass(ui.secondaryControl!);
    expect(document.querySelectorAll(`.${ui.primaryButton}`)).toHaveLength(1);

    expect(calledUrls.some((u) => u.includes("/api/v1/today"))).toBe(false);
    expect(calledUrls.some((u) => u.includes("/pantry-lots"))).toBe(false);
    expect(calledUrls.some((u) => u.includes("/dishes"))).toBe(false);

    await user.click(checkInLink);
    expect(
      await screen.findByRole("dialog", { name: "Đã nấu xong Cá kho tộ?" }),
    ).toBeInTheDocument();
    expect(calledUrls).toContain(
      `/api/v1/kitchen/planned-dishes/${PLANNED_ID_1}/check-in-preview`,
    );
    await user.click(screen.getByRole("button", { name: "Để sau" }));

    const overflowButtons = screen.getAllByRole("button", {
      name: "+3 nguyên liệu khác",
    });
    await user.click(overflowButtons[0]!);
    await waitFor(() => expect(router.state.location.pathname).toBe("/pantry"));
  });

  it("khi không có thẻ rã đông thì Check-in đã nấu là nút chính duy nhất", async () => {
    renderKitchenTodayPage(
      createTodayFetchMock({
        onQueue: () =>
          jsonResponse(200, makeQueue({ items: [makePlannedDish()] })),
      }),
    );

    const checkInLink = await screen.findByRole("button", {
      name: "Check-in đã nấu",
    });
    expect(checkInLink).toHaveClass(ui.primaryButton!);
    expect(document.querySelectorAll(`.${ui.primaryButton}`)).toHaveLength(1);
  });

  it("hiện trạng thái rỗng kèm nút chính khi cả reminder và hàng chờ đều trống, vẫn giữ dải cần dùng sớm", async () => {
    renderKitchenTodayPage(
      createTodayFetchMock({
        onUseSoon: () =>
          jsonResponse(200, {
            items: [makeTestLot({ label: "Rau cải" })],
            overflowCount: 0,
          }),
      }),
    );

    expect(
      await screen.findByText("Hôm nay bếp nhà chưa có việc gấp."),
    ).toBeInTheDocument();
    const emptyLink = screen.getByRole("link", {
      name: "Xem gợi ý & Chọn món",
    });
    expect(emptyLink).toHaveAttribute("href", "/planned-dishes");
    expect(emptyLink).toHaveClass(ui.primaryButton!);
    expect(document.querySelectorAll(`.${ui.primaryButton}`)).toHaveLength(1);
    expect(screen.getByText("Rau cải")).toBeInTheDocument();
  });

  it("hiện CardListSkeleton count 2 khi đang tải lần đầu", () => {
    renderKitchenTodayPage(
      createTodayFetchMock({
        onReminder: () => new Promise<Response>(() => {}),
        onQueue: () => new Promise<Response>(() => {}),
      }),
    );

    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(status.children).toHaveLength(2);
    expect(
      screen.queryByText("Hôm nay bếp nhà chưa có việc gấp."),
    ).not.toBeInTheDocument();
  });

  it("không báo rỗng khi reminder lỗi và hàng chờ rỗng, Thử lại chỉ tải lại reminder", async () => {
    const user = userEvent.setup();
    let reminderCalls = 0;
    let queueCalls = 0;

    renderKitchenTodayPage(
      createTodayFetchMock({
        onReminder: () => {
          reminderCalls += 1;
          return reminderCalls === 1
            ? makeErrorJson(503, "ERR_UNAVAILABLE")
            : jsonResponse(200, { reminder: null });
        },
        onQueue: () => {
          queueCalls += 1;
          return jsonResponse(200, makeQueue());
        },
      }),
    );

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(
      screen.queryByText("Hôm nay bếp nhà chưa có việc gấp."),
    ).not.toBeInTheDocument();
    expect(queueCalls).toBe(1);

    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(
      await screen.findByText("Hôm nay bếp nhà chưa có việc gấp."),
    ).toBeInTheDocument();
    expect(reminderCalls).toBe(2);
    expect(queueCalls).toBe(1);
  });

  it("báo lỗi riêng cho hàng chờ và dải cần dùng sớm mà vẫn giữ phần tải được", async () => {
    const user = userEvent.setup();
    let queueCalls = 0;
    let useSoonCalls = 0;

    renderKitchenTodayPage(
      createTodayFetchMock({
        onReminder: () =>
          jsonResponse(200, { reminder: makeDefrostReminder() }),
        onQueue: () => {
          queueCalls += 1;
          return makeErrorJson(503, "ERR_UNAVAILABLE");
        },
        onUseSoon: () => {
          useSoonCalls += 1;
          return makeErrorJson(503, "ERR_UNAVAILABLE");
        },
      }),
    );

    expect(
      await screen.findByRole("button", { name: "Đã lấy ra rã đông" }),
    ).toBeInTheDocument();
    const retryButtons = await screen.findAllByRole("button", {
      name: "Thử lại",
    });
    expect(retryButtons).toHaveLength(2);

    await user.click(retryButtons[0]!);
    await waitFor(() => expect(queueCalls).toBe(2));
    expect(useSoonCalls).toBe(1);
  });

  it("khi cả reminder và hàng chờ cùng lỗi chỉ hiện một thông báo và Thử lại tải lại cả hai", async () => {
    const user = userEvent.setup();
    let reminderCalls = 0;
    let queueCalls = 0;

    renderKitchenTodayPage(
      createTodayFetchMock({
        onReminder: () => {
          reminderCalls += 1;
          return makeErrorJson(503, "ERR_UNAVAILABLE");
        },
        onQueue: () => {
          queueCalls += 1;
          return makeErrorJson(503, "ERR_UNAVAILABLE");
        },
      }),
    );

    const alerts = await screen.findAllByRole("alert");
    expect(alerts).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() => {
      expect(reminderCalls).toBe(2);
      expect(queueCalls).toBe(2);
    });
  });

  it("chế độ chỉ đọc không gọi GET defrost-reminder, không treo skeleton, vẫn hiện tên món kế tiếp và ẩn link Check-in", async () => {
    let reminderCalls = 0;
    renderKitchenTodayPage(
      createTodayFetchMock({
        onReminder: () => {
          reminderCalls += 1;
          return jsonResponse(200, { reminder: makeDefrostReminder() });
        },
        onQueue: () =>
          jsonResponse(200, makeQueue({ items: [makePlannedDish()] })),
      }),
      { isReadOnly: true },
    );

    expect(await screen.findByText("Cá kho tộ")).toBeInTheDocument();
    expect(reminderCalls).toBe(0);
    expect(
      screen.queryByRole("button", { name: "Đã lấy ra rã đông" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Check-in đã nấu" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
