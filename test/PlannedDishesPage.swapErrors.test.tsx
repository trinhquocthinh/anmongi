import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KITCHEN_DISHES_QUERY_KEY } from "../src/shared/constants/kitchenDishesQueryKey";
import {
  clickSwapConfirm,
  makeSwapError,
  openPickAndConfirmSwap,
  waitForDialogClosed,
} from "./marketSwapTestHelpers";
import {
  createSwapFetchMock,
  jsonResponse,
  makeSwapResponse,
  PLANNED_ID_1,
  renderPlannedDishesPage,
} from "./plannedDishesTestHelpers";

describe("PlannedDishesPage — Đổi món tại chợ: lỗi, xung đột và chỉ đọc", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("xử lý ERR_DISH_NOT_FOUND, ERR_STALE_PLANNED_DISH_VERSION (Thử lại version+id mới) và ERR_PLANNED_DISH_NOT_PLANNED", async () => {
    const user = userEvent.setup();
    const swapBodies: Array<Record<string, unknown>> = [];
    let swapMode: "dish_not_found" | "stale" | "ok" | "not_planned" =
      "dish_not_found";

    const { queryClient } = renderPlannedDishesPage(
      createSwapFetchMock({
        onSwap: (body) => {
          swapBodies.push(body);
          if (swapMode === "dish_not_found") {
            swapMode = "stale";
            return makeSwapError(404, "ERR_DISH_NOT_FOUND", "Mất");
          }
          if (swapMode === "stale") {
            swapMode = "ok";
            return makeSwapError(409, "ERR_STALE_PLANNED_DISH_VERSION", "Cũ", {
              currentPlannedDish: { id: PLANNED_ID_1, version: 5, servings: 4 },
            });
          }
          if (swapMode === "not_planned") {
            return makeSwapError(409, "ERR_PLANNED_DISH_NOT_PLANNED", "Xong");
          }
          return jsonResponse(200, makeSwapResponse());
        },
      }),
    );

    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const dialog = await openPickAndConfirmSwap(user);

    expect(await within(dialog).findByRole("alert")).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: "Đổi sang món này" }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(invalidateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: KITCHEN_DISHES_QUERY_KEY }),
    );

    await user.click(
      within(dialog).getByRole("button", { name: /Cá chiên giòn/ }),
    );
    await clickSwapConfirm(user, dialog);
    const conflictDialog = await screen.findByRole("dialog");
    expect(
      within(conflictDialog).getByText(/Đổi sang Cá chiên giòn/),
    ).toBeInTheDocument();
    await user.click(
      within(conflictDialog).getByRole("button", { name: "Thử lại" }),
    );
    await waitFor(() => expect(swapBodies).toHaveLength(3));
    expect(swapBodies[2]?.expectedVersion).toBe(5);
    expect(swapBodies[2]?.clientCommandId).not.toBe(
      swapBodies[1]?.clientCommandId,
    );

    swapMode = "not_planned";
    await openPickAndConfirmSwap(user);
    await waitForDialogClosed();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /không còn ở trạng thái đang chờ nấu/i,
    );
  });

  it("GET candidates trả 404 ERR_NOT_FOUND thì đóng sheet + báo lỗi, và isReadOnly ẩn nút Đổi món", async () => {
    const user = userEvent.setup();
    const fetchMock = createSwapFetchMock({
      onCandidates: () => makeSwapError(404, "ERR_NOT_FOUND", "Mất"),
    });

    renderPlannedDishesPage(fetchMock);
    await user.click(
      await screen.findByRole("button", { name: "Đổi món Cá kho tộ" }),
    );
    await waitForDialogClosed();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Món sắp nấu" }),
    ).toHaveFocus();

    renderPlannedDishesPage(fetchMock, { isReadOnly: true });
    expect(screen.queryAllByRole("button", { name: /Đổi món/i })).toHaveLength(
      1,
    );
  });
});
