import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ui from "../src/shared/styles/kitchenUi.module.css";
import {
  createCheckInFetchMock,
  jsonResponse,
  LOT_ID_1,
  LOT_ID_2,
  makeCheckInPreview,
  makeCheckInResponse,
  makeDefrostReminder,
  makeErrorJson,
  makePlannedDish,
  makeQueue,
  makeTestLot,
  PLANNED_ID_1,
  renderCheckInFlow,
} from "./checkInTestHelpers";

const PLANNED_ID_2 = "11111111-1111-4111-8111-111111111102";

describe("CheckInPage — hiển thị, chọn lô, gửi thành công và chỉ đọc", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("mặc định Còn kể cả SINGLE_MEAL, giữ thứ tự server, không có trường hay chữ bị cấm", async () => {
    const preview = makeCheckInPreview({
      lots: [
        makeTestLot({
          id: LOT_ID_2,
          label: "Hành lá",
          storageZone: "PANTRY_AMBIENT",
          lotSize: "MULTI_MEAL",
        }),
        makeTestLot({
          id: LOT_ID_1,
          label: "Cá lóc",
          storageZone: "CHILLER",
          lotSize: "SINGLE_MEAL",
        }),
      ],
    });
    renderCheckInFlow(
      createCheckInFetchMock({ onPreview: () => jsonResponse(200, preview) }),
    );

    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Đã nấu xong Cá kho tộ?",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    expect(
      screen.getByText(
        "Mọi thứ mặc định là Còn — bạn chỉ cần chạm vào nguyên liệu đã hết",
      ),
    ).toBeInTheDocument();

    const groups = screen.getAllByRole("radiogroup");
    expect(groups).toHaveLength(2);
    expect(groups[0]).toHaveAccessibleName(/Hành lá/);
    expect(groups[1]).toHaveAccessibleName(/Cá lóc/);

    expect(
      within(groups[0]!).getByRole("radio", { name: /Còn/ }),
    ).toBeChecked();
    expect(
      within(groups[1]!).getByRole("radio", { name: /Còn/ }),
    ).toBeChecked();
    expect(screen.getByText(/Ngăn mát/)).toBeInTheDocument();
    expect(screen.getByText(/1 bữa/)).toBeInTheDocument();
    expect(screen.getByText(/Bên ngoài/)).toBeInTheDocument();
    expect(screen.getByText(/Nhiều bữa/)).toBeInTheDocument();

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    const pageText = document.body.textContent ?? "";
    expect(pageText).not.toMatch(
      /calo|streak|ai ăn|khẩu phần thực ăn|ghi chú/i,
    );
    expect(document.querySelectorAll(`.${ui.primaryButton}`)).toHaveLength(1);
  });

  it("gửi đúng usedUpLotIds với body đúng 3 khóa; đổi Hết rồi về Còn thì không gửi lô đó", async () => {
    const user = userEvent.setup();
    let capturedBody: Record<string, unknown> | null = null;
    renderCheckInFlow(
      createCheckInFetchMock({
        onSubmit: (_url, body) => {
          capturedBody = body;
          return jsonResponse(
            201,
            makeCheckInResponse({
              closedLotIds: [LOT_ID_2],
              remainingLotIds: [LOT_ID_1],
            }),
          );
        },
      }),
    );

    const fishGroup = await screen.findByRole("radiogroup", { name: /Cá lóc/ });
    const onionGroup = screen.getByRole("radiogroup", { name: /Hành lá/ });

    await user.click(within(fishGroup).getByRole("radio", { name: /Hết/ }));
    await user.click(within(onionGroup).getByRole("radio", { name: /Hết/ }));
    await user.click(within(fishGroup).getByRole("radio", { name: /Còn/ }));

    await user.click(screen.getByRole("button", { name: "Xong" }));

    await waitFor(() => expect(capturedBody).not.toBeNull());
    expect(Object.keys(capturedBody!).sort()).toEqual([
      "clientCommandId",
      "expectedVersion",
      "usedUpLotIds",
    ]);
    expect(capturedBody!.expectedVersion).toBe(1);
    expect(capturedBody!.usedUpLotIds).toEqual([LOT_ID_2]);
  });

  it("0 lô không tự gửi, hiện thông báo rỗng và bấm Xong gửi [] rồi về /today trong 2 giây", async () => {
    const user = userEvent.setup();
    let submitCount = 0;
    let capturedBody: Record<string, unknown> | null = null;

    const { router } = renderCheckInFlow(
      createCheckInFetchMock({
        onPreview: () => jsonResponse(200, makeCheckInPreview({ lots: [] })),
        onSubmit: (_url, body) => {
          submitCount += 1;
          capturedBody = body;
          return jsonResponse(
            201,
            makeCheckInResponse({ closedLotIds: [], remainingLotIds: [] }),
          );
        },
      }),
    );

    expect(
      await screen.findByText("Không có lô nào trong Bếp nhà cần cập nhật."),
    ).toBeInTheDocument();
    expect(submitCount).toBe(0);

    const start = Date.now();
    await user.click(screen.getByRole("button", { name: "Xong" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/today"));
    expect(Date.now() - start).toBeLessThan(2000);
    expect(submitCount).toBe(1);
    expect(capturedBody!.usedUpLotIds).toEqual([]);
  });

  it("sau khi xong: thẻ rã đông món kế tiếp hiện ngay ở K03 và thông báo thành công chỉ hiện đúng một lần", async () => {
    const user = userEvent.setup();
    const nextReminder = makeDefrostReminder({
      plannedDishId: PLANNED_ID_2,
      plannedDishName: "Thịt kho tàu",
      frozenIngredientLabels: ["Thịt ba chỉ"],
    });
    const nextDish = makePlannedDish({
      id: PLANNED_ID_2,
      dishSnapshot: {
        ...makePlannedDish().dishSnapshot,
        name: "Thịt kho tàu",
      },
    });

    const { router } = renderCheckInFlow(
      createCheckInFetchMock({
        onSubmit: () =>
          jsonResponse(
            201,
            makeCheckInResponse({ openDefrostReminder: nextReminder }),
          ),
        onReminder: () => jsonResponse(200, { reminder: nextReminder }),
        onQueue: () => jsonResponse(200, makeQueue({ items: [nextDish] })),
      }),
    );

    await user.click(await screen.findByRole("button", { name: "Xong" }));

    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Thịt kho tàu · Lấy Thịt ba chỉ từ ngăn đông xuống ngăn mát",
      }),
    ).toBeInTheDocument();
    const toast = screen.getByText("Đã ghi nhận đã nấu");
    expect(toast).toHaveAttribute("role", "status");
    expect(toast).toHaveClass(ui.statusToast!);

    await waitFor(() => expect(router.state.location.state).toBeNull());

    await router.navigate("/pantry");
    await screen.findByText("Trang Bếp nhà");
    await router.navigate(-1);
    await screen.findByText("Thịt kho tàu");
    expect(screen.queryByText("Đã ghi nhận đã nấu")).not.toBeInTheDocument();
  });

  it("hiện CardListSkeleton count 2 khi đang tải và InlineErrorAlert kèm Thử lại khi lỗi tải", async () => {
    const user = userEvent.setup();
    let previewCalls = 0;
    renderCheckInFlow(
      createCheckInFetchMock({
        onPreview: () => {
          previewCalls += 1;
          return previewCalls === 1
            ? makeErrorJson(503, "ERR_UNAVAILABLE")
            : jsonResponse(200, makeCheckInPreview());
        },
      }),
    );

    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(status.children).toHaveLength(2);
    expect(
      screen.queryByRole("button", { name: "Xong" }),
    ).not.toBeInTheDocument();

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Đã nấu xong Cá kho tộ?",
      }),
    ).toBeInTheDocument();
  });

  it("chế độ chỉ đọc không gọi GET preview, ẩn nút Xong, hiện thông báo và link về /today", () => {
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
      screen.queryByRole("button", { name: "Xong" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/chờ xóa/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Hôm nay/i })).toHaveAttribute(
      "href",
      "/today",
    );
  });
});
