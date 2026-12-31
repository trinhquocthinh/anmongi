import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import { clearPendingPrefill } from "../src/shared/utils/prefill/prefillHolder";
import { renderShopping } from "./shoppingUiTestHelpers";
afterEach(() => {
  clearPendingPrefill();
  window.history.replaceState(null, "", "/");
});
it("accepts a new prefill link while the shopping route stays mounted", async () => {
  const view = renderShopping();
  const user = userEvent.setup();
  await act(() =>
    view.router.navigate("/shopping-list?prefillText=Link+mới&foo=bar"),
  );
  expect(await screen.findByText("Link mới")).toBeInTheDocument();
  await waitFor(() =>
    expect(view.router.state.location.search).toBe("?foo=bar"),
  );
  await user.click(screen.getByRole("button", { name: "Bỏ" }));
  expect(screen.queryByText("Link mới")).not.toBeInTheDocument();
});

it("TC-134.core: hiện mã HTML trong prefillText thành chữ thuần", async () => {
  const payload = '<img src=x onerror="window.__xss=1">';
  const view = renderShopping();
  await act(() =>
    view.router.navigate(
      `/shopping-list?prefillText=${encodeURIComponent(payload)}`,
    ),
  );
  expect(await screen.findByText(payload)).toBeInTheDocument();
  expect(document.querySelector('img[src="x"]')).toBeNull();
  expect(window).not.toHaveProperty("__xss");
});
