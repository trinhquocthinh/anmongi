import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PANTRY_LOTS_QUERY_KEY,
  PANTRY_USE_SOON_QUERY_KEY,
} from "../src/features/pantry-lots/application/pantryLotsPort";
import { PLANNED_DISHES_QUERY_KEY } from "../src/features/planned-dishes/application/plannedDishesPort";
import { DEFROST_REMINDER_QUERY_KEY } from "../src/shared/constants/defrostReminderQueryKey";
import {
  createTodayFetchMock,
  jsonResponse,
  makeDefrostReminder,
  makeErrorJson,
  makeMarkDefrostDoneResponse,
  makePlannedDish,
  makeQueue,
  REMINDER_ID_1,
  renderKitchenTodayPage,
} from "./kitchenTodayTestHelpers";

describe("KitchenTodayPage — bấm Đã lấy ra rã đông", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("gửi đúng body, chống bấm đúp, cập nhật cache, invalidate đủ 4 key, hiện toast và đưa focus về lời chào", async () => {
    const user = userEvent.setup();
    const postBodies: Array<Record<string, unknown>> = [];
    let releasePost: (() => void) | null = null;
    let reminderState = makeDefrostReminder();

    const { queryClient } = renderKitchenTodayPage(
      createTodayFetchMock({
        onReminder: () =>
          jsonResponse(200, {
            reminder: reminderState.status === "OPEN" ? reminderState : null,
          }),
        onQueue: () =>
          jsonResponse(200, makeQueue({ items: [makePlannedDish()] })),
        onMarkDone: async (url, body) => {
          expect(url).toBe(
            `/api/v1/kitchen/defrost-reminders/${REMINDER_ID_1}/done`,
          );
          postBodies.push(body);
          await new Promise<void>((r) => {
            releasePost = r;
          });
          reminderState = { ...reminderState, status: "DONE" };
          return jsonResponse(200, makeMarkDefrostDoneResponse(reminderState));
        },
      }),
    );

    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const btn = await screen.findByRole("button", {
      name: "Đã lấy ra rã đông",
    });

    const clickA = user.click(btn);
    const clickB = user.click(btn);
    await waitFor(() => expect(releasePost).not.toBeNull());
    expect(btn).toHaveAttribute("aria-disabled", "true");
    expect(btn).toHaveTextContent("Đã lấy ra rã đông");
    expect(postBodies).toHaveLength(1);
    expect(postBodies[0]).toMatchObject({ moveFrozenLotsToChiller: true });
    expect(typeof postBodies[0]?.clientCommandId).toBe("string");

    releasePost!();
    await Promise.all([clickA, clickB]);

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Đã ghi nhận lấy đồ ra rã đông.",
    );
    expect(
      screen.queryByRole("button", { name: "Đã lấy ra rã đông" }),
    ).not.toBeInTheDocument();
    expect(queryClient.getQueryData(DEFROST_REMINDER_QUERY_KEY)).toEqual({
      reminder: null,
    });
    for (const key of [
      DEFROST_REMINDER_QUERY_KEY,
      PLANNED_DISHES_QUERY_KEY,
      PANTRY_LOTS_QUERY_KEY,
      PANTRY_USE_SOON_QUERY_KEY,
    ]) {
      expect(invalidateSpy).toHaveBeenCalledWith(
        expect.objectContaining({ queryKey: key }),
      );
    }
    expect(document.activeElement).not.toBe(document.body);
    expect(screen.getByText(/^Chào buổi /)).toHaveFocus();
  });

  it("giữ nguyên clientCommandId sau 5xx và mất mạng, sinh id mới sau khi mã lệnh bị từ chối", async () => {
    const user = userEvent.setup();
    const postBodies: Array<Record<string, unknown>> = [];

    renderKitchenTodayPage(
      createTodayFetchMock({
        onReminder: () =>
          jsonResponse(200, { reminder: makeDefrostReminder() }),
        onMarkDone: (_url, body) => {
          postBodies.push(body);
          if (postBodies.length === 1) {
            return makeErrorJson(503, "ERR_INTERNAL");
          }
          if (postBodies.length === 2) {
            throw new TypeError("Failed to fetch");
          }
          if (postBodies.length === 3) {
            return makeErrorJson(409, "ERR_COMMAND_ID_CONFLICT");
          }
          return jsonResponse(200, makeMarkDefrostDoneResponse());
        },
      }),
    );

    const btn = await screen.findByRole("button", {
      name: "Đã lấy ra rã đông",
    });
    await user.click(btn);
    expect(await screen.findByRole("alert")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(postBodies).toHaveLength(2));
    expect(postBodies[1]?.clientCommandId).toBe(postBodies[0]?.clientCommandId);

    await user.click(btn);
    await waitFor(() => expect(postBodies).toHaveLength(3));
    expect(postBodies[2]?.clientCommandId).toBe(postBodies[0]?.clientCommandId);

    await user.click(btn);
    await waitFor(() => expect(postBodies).toHaveLength(4));
    expect(postBodies[3]?.clientCommandId).not.toBe(
      postBodies[0]?.clientCommandId,
    );
  });

  it("409 ERR_INVALID_STATE hoặc 404 ERR_NOT_FOUND báo lỗi ở đầu trang, tải lại reminder + hàng chờ và giữ focus không rơi về body", async () => {
    const user = userEvent.setup();
    for (const [status, code] of [
      [409, "ERR_INVALID_STATE"],
      [404, "ERR_NOT_FOUND"],
    ] as const) {
      let reminderCalls = 0;
      let queueCalls = 0;
      const { queryClient } = renderKitchenTodayPage(
        createTodayFetchMock({
          onReminder: () => {
            reminderCalls += 1;
            return jsonResponse(200, {
              reminder: reminderCalls === 1 ? makeDefrostReminder() : null,
            });
          },
          onQueue: () => {
            queueCalls += 1;
            return jsonResponse(200, makeQueue({ items: [makePlannedDish()] }));
          },
          onMarkDone: () => makeErrorJson(status, code),
        }),
      );

      await user.click(
        await screen.findByRole("button", { name: "Đã lấy ra rã đông" }),
      );

      await waitFor(() => {
        expect(reminderCalls).toBeGreaterThanOrEqual(2);
        expect(queueCalls).toBeGreaterThanOrEqual(2);
      });
      expect(
        screen.queryByRole("button", { name: "Đã lấy ra rã đông" }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      expect(document.activeElement).not.toBe(document.body);
      queryClient.clear();
      document.body.innerHTML = "";
    }
  });
});
