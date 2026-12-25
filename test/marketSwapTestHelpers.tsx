import { screen, waitFor, within } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import { expect } from "vitest";
import {
  jsonResponse,
  makeDish,
  makeSuggestionItem,
  openSwapAndPickDish,
  TEST_REQUEST_ID,
} from "./plannedDishesTestHelpers";

export const PORK_ITEM = makeSuggestionItem({
  dish: makeDish({ id: "dish_seed_thit_kho", name: "Thịt kho trứng" }),
});

export function makeSwapError(
  status: number,
  code: string,
  message: string,
  details?: Record<string, unknown>,
): Response {
  return jsonResponse(status, {
    error: {
      code,
      message,
      requestId: TEST_REQUEST_ID,
      ...(details ? { details } : {}),
    },
  });
}

export async function clickSwapConfirm(
  user: ReturnType<typeof userEvent.setup>,
  dialog: HTMLElement,
) {
  const btn = within(dialog).getByRole("button", { name: "Đổi sang món này" });
  await user.click(btn);
  return btn;
}

export async function openPickAndConfirmSwap(
  user: ReturnType<typeof userEvent.setup>,
  targetName = "Cá kho tộ",
  candidateRe: string | RegExp = "Cá chiên giòn",
) {
  const dialog = await openSwapAndPickDish(user, targetName, candidateRe);
  await clickSwapConfirm(user, dialog);
  return dialog;
}

export async function waitForDialogClosed() {
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
}

export async function filterPorkThenReset(
  user: ReturnType<typeof userEvent.setup>,
  dialog: HTMLElement,
  waitFn: () => Promise<void>,
) {
  await user.click(within(dialog).getByRole("button", { name: "Heo" }));
  await waitFn();
  await user.click(within(dialog).getByRole("button", { name: "Heo" }));
}
