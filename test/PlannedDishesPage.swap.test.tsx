import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFROST_REMINDER_QUERY_KEY } from "../src/shared/constants/defrostReminderQueryKey";
import {
  clickSwapConfirm,
  filterPorkThenReset,
  makeSwapError,
  PORK_ITEM,
  waitForDialogClosed,
} from "./marketSwapTestHelpers";
import {
  createSwapFetchMock,
  jsonResponse,
  makePlannedDish,
  makeQueue,
  makeSwapCandidates,
  makeSwapResponse,
  openSwapAndPickDish,
  PLANNED_ID_1,
  renderPlannedDishesPage,
} from "./plannedDishesTestHelpers";

describe("PlannedDishesPage — Đổi món tại chợ (K04a)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("lọc chip gửi đúng marketGroup, bỏ lọc, bỏ chọn khi món biến mất, đổi món không gửi servings và invalidate đủ query", async () => {
    const user = userEvent.setup();
    const candidateUrls: string[] = [];
    const swapBodies: Array<Record<string, unknown>> = [];
    let queue = makeQueue({ items: [makePlannedDish({ id: PLANNED_ID_1 })] });

    const { queryClient } = renderPlannedDishesPage(
      createSwapFetchMock({
        onQueue: () => jsonResponse(200, queue),
        onCandidates: (url) => {
          candidateUrls.push(url);
          return url.includes("marketGroup=PORK")
            ? jsonResponse(200, makeSwapCandidates({ items: [PORK_ITEM] }))
            : jsonResponse(200, makeSwapCandidates());
        },
        onSwap: (body) => {
          swapBodies.push(body);
          queue = makeQueue({
            queueVersion: 2,
            items: [makeSwapResponse().replacement],
          });
          return jsonResponse(200, makeSwapResponse());
        },
      }),
    );

    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const dialog = await openSwapAndPickDish(user);
    expect(
      within(dialog).getByRole("button", { name: "Đổi sang món này" }),
    ).toHaveAttribute("aria-disabled", "false");

    await filterPorkThenReset(user, dialog, async () => {
      await waitFor(() =>
        expect(candidateUrls.some((u) => u.includes("marketGroup=PORK"))).toBe(
          true,
        ),
      );
      await waitFor(() =>
        expect(
          within(dialog).getByRole("button", { name: "Đổi sang món này" }),
        ).toHaveAttribute("aria-disabled", "true"),
      );
    });

    await user.click(
      await within(dialog).findByRole("button", { name: /Cá chiên giòn/ }),
    );
    expect(candidateUrls.at(-1)).not.toContain("marketGroup=");
    await clickSwapConfirm(user, dialog);

    await waitForDialogClosed();
    expect(swapBodies).toHaveLength(1);
    expect(swapBodies[0]).toMatchObject({
      expectedVersion: 1,
      replacementDishId: "dish_seed_ca_chien",
    });
    expect("servings" in swapBodies[0]!).toBe(false);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Đã đổi sang Cá chiên giòn. Đồ đã mua cho món cũ vẫn được giữ lại chờ cất tủ.",
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "Món sắp nấu" }),
    ).toHaveFocus();
    expect(invalidateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: DEFROST_REMINDER_QUERY_KEY }),
    );
  });

  it("giữ nguyên clientCommandId khi Thử lại sau 503 và lỗi mạng, sinh mã mới ở lượt chạm mới, bấm đôi chỉ 1 POST", async () => {
    const user = userEvent.setup();
    const swapBodies: Array<Record<string, unknown>> = [];
    let attempt = 0;
    let releaseLast: (() => void) | null = null;

    renderPlannedDishesPage(
      createSwapFetchMock({
        onSwap: async (body) => {
          attempt += 1;
          swapBodies.push(body);
          if (attempt === 1) return makeSwapError(503, "ERR_INTERNAL", "Bận");
          if (attempt === 2) throw new TypeError("Failed to fetch");
          if (attempt === 4) {
            await new Promise<void>((r) => {
              releaseLast = r;
            });
          }
          return jsonResponse(200, makeSwapResponse());
        },
      }),
    );

    const dialog = await openSwapAndPickDish(user);
    await clickSwapConfirm(user, dialog);
    expect(await within(dialog).findByRole("alert")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(swapBodies).toHaveLength(2));
    expect(swapBodies[1]?.clientCommandId).toBe(swapBodies[0]?.clientCommandId);

    await user.click(within(dialog).getByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(swapBodies).toHaveLength(3));
    expect(swapBodies[2]?.clientCommandId).toBe(swapBodies[0]?.clientCommandId);

    const dialog2 = await openSwapAndPickDish(user);
    const confirm2 = within(dialog2).getByRole("button", {
      name: "Đổi sang món này",
    });
    const clickA = user.click(confirm2);
    const clickB = user.click(confirm2);
    await waitFor(() => expect(swapBodies).toHaveLength(4));
    expect(swapBodies[3]?.clientCommandId).not.toBe(
      swapBodies[0]?.clientCommandId,
    );
    releaseLast!();
    await Promise.all([clickA, clickB]);
    expect(swapBodies).toHaveLength(4);
  });
});
