import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  filterPorkThenReset,
  makeSwapError,
  PORK_ITEM,
} from "./marketSwapTestHelpers";
import {
  createSwapFetchMock,
  jsonResponse,
  makeSwapCandidates,
  makeSwapResponse,
  openSwapAndPickDish,
  renderPlannedDishesPage,
} from "./plannedDishesTestHelpers";

describe("PlannedDishesPage — Review K04a (điểm 1-3)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("khóa chọn món, chip và nút ẩn/hiện khi đang gửi swap", async () => {
    const user = userEvent.setup();
    let releaseSwap: (() => void) | null = null;
    let candidatesGets = 0;

    renderPlannedDishesPage(
      createSwapFetchMock({
        onCandidates: () => {
          candidatesGets += 1;
          return jsonResponse(
            200,
            makeSwapCandidates({ hiddenDislikedCount: 1 }),
          );
        },
        onSwap: async () => {
          await new Promise<void>((r) => {
            releaseSwap = r;
          });
          return jsonResponse(200, makeSwapResponse());
        },
      }),
    );

    const dialog = await openSwapAndPickDish(user);
    const confirmClick = user.click(
      within(dialog).getByRole("button", { name: "Đổi sang món này" }),
    );
    await waitFor(() => expect(releaseSwap).not.toBeNull());

    const porkBtn = within(dialog).getByRole("button", {
      name: "Thịt kho trứng",
    });
    const heoChip = within(dialog).getByRole("button", { name: "Heo" });
    const dislikedBtn = within(dialog).getByRole("button", {
      name: "Hiện món có người không ăn",
    });
    await user.click(porkBtn);
    await user.click(heoChip);
    await user.click(dislikedBtn);

    expect(porkBtn).toHaveAttribute("aria-pressed", "false");
    expect(heoChip).toHaveAttribute("aria-pressed", "false");
    expect(heoChip).toHaveAttribute("aria-disabled", "true");
    expect(dislikedBtn).toHaveAttribute("aria-disabled", "true");
    expect(candidatesGets).toBe(1);

    releaseSwap!();
    await confirmClick;
  });

  it("bấm Đổi sang món này sau 5xx giữ nguyên clientCommandId kể cả sau đổi chip chọn lại cùng món", async () => {
    const user = userEvent.setup();
    const swapBodies: Array<Record<string, unknown>> = [];

    renderPlannedDishesPage(
      createSwapFetchMock({
        onCandidates: (url) =>
          url.includes("marketGroup=PORK")
            ? jsonResponse(200, makeSwapCandidates({ items: [PORK_ITEM] }))
            : jsonResponse(200, makeSwapCandidates()),
        onSwap: (body) => {
          swapBodies.push(body);
          if (swapBodies.length < 4) {
            return makeSwapError(503, "ERR_INTERNAL", "Bận");
          }
          return jsonResponse(
            200,
            makeSwapResponse("Thịt kho trứng", "dish_seed_thit_kho"),
          );
        },
      }),
    );

    const dialog = await openSwapAndPickDish(user);
    const confirm = within(dialog).getByRole("button", {
      name: "Đổi sang món này",
    });
    await user.click(confirm);
    await within(dialog).findByRole("alert");
    await user.click(confirm);
    await waitFor(() => expect(swapBodies).toHaveLength(2));
    expect(swapBodies[1]?.clientCommandId).toBe(swapBodies[0]?.clientCommandId);

    await filterPorkThenReset(user, dialog, async () => {
      await waitFor(() =>
        expect(confirm).toHaveAttribute("aria-disabled", "true"),
      );
    });
    await user.click(
      await within(dialog).findByRole("button", { name: "Cá chiên giòn" }),
    );
    await user.click(confirm);
    await waitFor(() => expect(swapBodies).toHaveLength(3));
    expect(swapBodies[2]?.clientCommandId).toBe(swapBodies[0]?.clientCommandId);

    await user.click(
      within(dialog).getByRole("button", { name: "Thịt kho trứng" }),
    );
    await user.click(confirm);
    await waitFor(() => expect(swapBodies).toHaveLength(4));
    expect(swapBodies[3]?.clientCommandId).not.toBe(
      swapBodies[0]?.clientCommandId,
    );
  });

  it("đổi chip lấy từ cache làm món biến mất phải bỏ chọn hẳn khi quay lại bộ lọc cũ", async () => {
    const user = userEvent.setup();
    let porkGets = 0;

    renderPlannedDishesPage(
      createSwapFetchMock({
        onCandidates: (url) => {
          if (url.includes("marketGroup=PORK")) {
            porkGets += 1;
            if (porkGets === 2) return new Promise<Response>(() => {});
            return jsonResponse(
              200,
              makeSwapCandidates({ items: [PORK_ITEM] }),
            );
          }
          return jsonResponse(200, makeSwapCandidates());
        },
      }),
    );

    await user.click(
      await screen.findByRole("button", { name: "Đổi món Cá kho tộ" }),
    );
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("button", { name: "Cá chiên giòn" });

    const waitFishHidden = () =>
      waitFor(() =>
        expect(
          within(dialog).queryByRole("button", { name: "Cá chiên giòn" }),
        ).not.toBeInTheDocument(),
      );

    await filterPorkThenReset(user, dialog, waitFishHidden);
    await user.click(
      await within(dialog).findByRole("button", { name: "Cá chiên giòn" }),
    );
    await filterPorkThenReset(user, dialog, waitFishHidden);

    const fishBtn = await within(dialog).findByRole("button", {
      name: "Cá chiên giòn",
    });
    expect(fishBtn).toHaveAttribute("aria-pressed", "false");
  });
});
