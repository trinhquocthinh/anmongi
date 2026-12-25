import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SWAP_CANDIDATES_QUERY_KEY_PREFIX } from "../src/features/planned-dishes/application/plannedDishesPort";
import {
  clickSwapConfirm,
  makeSwapError,
  openPickAndConfirmSwap,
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

describe("PlannedDishesPage — Review K04a (điểm 4-6)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("POST swap trả 404 ERR_NOT_FOUND đóng sheet, báo lỗi và tải lại hàng chờ", async () => {
    const user = userEvent.setup();
    let queueGets = 0;

    renderPlannedDishesPage(
      createSwapFetchMock({
        onQueue: () => {
          queueGets += 1;
          return jsonResponse(
            200,
            makeQueue({ items: [makePlannedDish({ id: PLANNED_ID_1 })] }),
          );
        },
        onSwap: () => makeSwapError(404, "ERR_NOT_FOUND", "Không tìm thấy"),
      }),
    );

    await openPickAndConfirmSwap(user);
    await waitForDialogClosed();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Không tìm thấy/,
    );
    await waitFor(() => expect(queueGets).toBeGreaterThanOrEqual(2));
  });

  it("mở lại sheet tải mới dù staleTime 30s và swap xong invalidate swap-candidates", async () => {
    const user = userEvent.setup();
    let candidatesGets = 0;

    const { queryClient } = renderPlannedDishesPage(
      createSwapFetchMock({
        onCandidates: () => {
          candidatesGets += 1;
          return jsonResponse(200, makeSwapCandidates());
        },
      }),
      { staleTime: 30_000 },
    );
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    await user.click(
      await screen.findByRole("button", { name: "Đổi món Cá kho tộ" }),
    );
    const d1 = await screen.findByRole("dialog");
    await within(d1).findByRole("button", { name: "Cá chiên giòn" });
    await user.click(within(d1).getByRole("button", { name: "Đóng" }));

    const d2 = await openSwapAndPickDish(user);
    await waitFor(() => expect(candidatesGets).toBe(2));
    await clickSwapConfirm(user, d2);
    await waitFor(() =>
      expect(invalidateSpy).toHaveBeenCalledWith(
        expect.objectContaining({ queryKey: SWAP_CANDIDATES_QUERY_KEY_PREFIX }),
      ),
    );
  });

  it("focus về tiêu đề Món sắp nấu sau khi sheet đóng, trước và sau khi hàng chờ chậm tải xong", async () => {
    const user = userEvent.setup();
    let queueGets = 0;
    let releaseQueue: (() => void) | null = null;
    let queue = makeQueue({ items: [makePlannedDish({ id: PLANNED_ID_1 })] });

    renderPlannedDishesPage(
      createSwapFetchMock({
        onQueue: async () => {
          queueGets += 1;
          if (queueGets === 2) {
            await new Promise<void>((r) => {
              releaseQueue = r;
            });
          }
          return jsonResponse(200, queue);
        },
        onSwap: () => {
          queue = makeQueue({
            queueVersion: 2,
            items: [makeSwapResponse().replacement],
          });
          return jsonResponse(200, makeSwapResponse());
        },
      }),
    );

    await openPickAndConfirmSwap(user);
    await waitForDialogClosed();
    const heading = screen.getByRole("heading", {
      level: 2,
      name: "Món sắp nấu",
    });
    expect(heading).toHaveFocus();

    await waitFor(() => expect(releaseQueue).not.toBeNull());
    releaseQueue!();
    await screen.findByRole("button", { name: "Đổi món Cá chiên giòn" });
    expect(heading).toHaveFocus();
  });
});
