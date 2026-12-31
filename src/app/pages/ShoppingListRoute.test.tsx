import { act, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { renderAppAt, statusBody } from "../../../test/appShellTestHelpers";
import { jsonResponse } from "../../../test/kitchenTodayTestHelpers";
import { makeShoppingList } from "../../../e2e/shoppingFixtures";
import { makePlannedQueue } from "../../../e2e/apiFixtures";
import {
  clearPendingPrefill,
  peekPendingPrefill,
} from "../../shared/utils/prefill/prefillHolder";
afterEach(() => {
  vi.restoreAllMocks();
  clearPendingPrefill();
  window.history.replaceState(null, "", "/");
});
it("keeps the prefill RAM handoff when kitchen status resolves after the shopping route", async () => {
  let resolveStatus!: (value: Response) => void;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const path = String(input);
    if (path.endsWith("/status"))
      return new Promise<Response>((resolve) => {
        resolveStatus = resolve;
      });
    if (path.endsWith("/shopping-items"))
      return jsonResponse(200, makeShoppingList());
    if (path.endsWith("/planned-dishes"))
      return jsonResponse(200, makePlannedQueue());
    return jsonResponse(200, { profile: null, favoriteDishIds: [] });
  });
  window.history.replaceState(null, "", "/shopping-list?prefillText=Nháp+bếp");
  const { router } = renderAppAt(["/shopping-list?prefillText=Nháp+bếp"], true);
  await waitFor(() => expect(resolveStatus).toBeTypeOf("function"));
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
  await act(async () => resolveStatus(jsonResponse(200, statusBody(false))));
  await waitFor(() =>
    expect(router.state.location.pathname).toBe("/onboarding"),
  );
  expect(peekPendingPrefill()).toBe("Nháp bếp");
  expect(JSON.stringify(router.state.location.state)).not.toContain(
    "prefillText",
  );
  expect(window.location.search).not.toContain("prefillText");
});
