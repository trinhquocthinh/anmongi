import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { makePlannedQueue } from "../e2e/apiFixtures";
import {
  clearPendingPrefill,
  setPendingPrefill,
} from "../src/shared/utils/prefill/prefillHolder";
import {
  emptyShopping,
  item,
  json,
  renderShopping,
} from "./shoppingUiTestHelpers";
const privacy =
  "Chỉ ghi tên món hoặc đồ cần mua; không ghi bệnh lý, dị ứng hay tên thuốc của người trong nhà.";
describe("K08 shopping list", () => {
  afterEach(() => {
    clearPendingPrefill();
    window.history.replaceState(null, "", "/");
  });
  it("loads two skeleton aisles then shows exact empty state and privacy hint", async () => {
    renderShopping();
    expect(
      screen.getByRole("status", { name: /Đang tải/ }).children,
    ).toHaveLength(2);
    expect(
      await screen.findByText(
        "Danh sách đi chợ đang trống — chọn món ở 'Món sắp nấu' hoặc gõ thêm đồ cần mua ở trên nhé.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(privacy)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Cất tất cả/ }),
    ).not.toBeInTheDocument();
  });
  it("groups both bands, hides empty aisles and P6.3 actions at level 0, has no money fields", async () => {
    renderShopping({
      data: {
        ...emptyShopping,
        toBuy: [item()],
        inStockCheck: [
          item({
            id: "55555555-5555-4555-8555-555555555555",
            label: "Rau cải",
            aisle: "VEG_HERB",
            pantryStockBadge: "REVIEW_NEEDED",
          }),
          item({
            id: "66666666-6666-4666-8666-666666666666",
            label: "Trứng",
            aisle: "CHILLED_EGG_TOFU",
            pantryStockBadge: "IN_STOCK",
          }),
        ],
      },
    });
    expect(
      await screen.findByRole("heading", { name: "Cần mua" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Nhà còn, kiểm tra đủ không" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Chưa rõ, kiểm tra ở nhà")).toBeInTheDocument();
    expect(screen.getByText("Nhà đang có")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Đồ khô & gia vị" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Đổi tên|Hoàn tác|Rà nhanh/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Cần xác nhận lại/)).not.toBeInTheDocument();
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    expect(screen.getAllByText("3 phần")[0]).toBeInTheDocument();
  });
  it("adds manually only on submit, counts text, validates empty, marks bought and deletes OPEN", async () => {
    const user = userEvent.setup();
    const view = renderShopping({
      data: { ...emptyShopping, toBuy: [item()] },
    });
    const input = await screen.findByRole("textbox", { name: "Đồ cần mua" });
    await user.click(screen.getByRole("button", { name: "+ Thêm đồ cần mua" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Vui lòng nhập tên mục cần mua",
    );
    await user.type(input, "Muối");
    expect(screen.getByText("4/200")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "+ Thêm đồ cần mua" }));
    await waitFor(() =>
      expect(view.fetchMock).toHaveBeenCalledWith(
        "/api/v1/kitchen/shopping-items",
        expect.objectContaining({
          method: "POST",
          body: expect.stringContaining('"sourceKind":"MANUAL"'),
        }),
      ),
    );
    await user.click(screen.getByRole("checkbox", { name: "Đã mua Cá lóc" }));
    await waitFor(() =>
      expect(
        view.fetchMock.mock.calls.some(([p]) => String(p).endsWith("/bought")),
      ).toBe(true),
    );
    await user.click(screen.getByRole("button", { name: "Xóa Cá lóc" }));
    await waitFor(() =>
      expect(
        view.fetchMock.mock.calls.some(([, i]) => i?.method === "DELETE"),
      ).toBe(true),
    );
  });
  it("opens the existing market swap for each referenced planned dish", async () => {
    const user = userEvent.setup();
    const refs = makePlannedQueue().items.map((d) => ({
      kind: "PLANNED_DISH" as const,
      plannedDishId: d.id,
      dishName: d.dishSnapshot.name,
      servings: d.servings,
      isMainIngredient: true,
    }));
    renderShopping({
      data: { ...emptyShopping, toBuy: [item({ sourceRefs: refs })] },
    });
    await user.click(
      await screen.findByRole("button", { name: "Đổi món Cá kho tộ" }),
    );
    expect(
      await screen.findByRole("dialog", {
        name: "Đổi món Cá kho tộ ngay tại chợ",
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Cá chiên giòn")).toBeInTheDocument();
  });
  it("shows inline load errors with retry", async () => {
    renderShopping({ loadError: true });
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });
  it.each([{ isReadOnly: true }])(
    "disables writes and draft controls for %j",
    async (flags) => {
      renderShopping({
        ...flags,
        url: "/shopping-list?prefillText=Muoi",
        data: {
          ...emptyShopping,
          toBuy: [item()],
          boughtPendingStore: [
            item({
              id: "55555555-5555-4555-8555-555555555555",
              status: "BOUGHT",
            }),
          ],
        },
      });
      await screen.findByRole("heading", { name: "Cần mua" });
      for (const button of screen.getAllByRole("button"))
        expect(button).toBeDisabled();
      expect(screen.getByRole("checkbox")).toBeDisabled();
    },
  );
  it("keeps queueable writes available offline and disables deletion", async () => {
    renderShopping({
      isOnline: false,
      data: { ...emptyShopping, toBuy: [item()] },
    });
    await screen.findByRole("heading", { name: "Cần mua" });
    expect(
      screen.getByRole("button", { name: "+ Thêm đồ cần mua" }),
    ).toBeEnabled();
    expect(screen.getByRole("checkbox")).toBeEnabled();
    expect(screen.getByRole("button", { name: /Xóa/ })).toBeDisabled();
  });
  it("TC-134.core renders prefill literally, synchronizes URL/router, saves only explicitly and never repeats after remount", async () => {
    const user = userEvent.setup();
    const text = "<img src=x onerror=alert(1)>";
    window.history.replaceState(
      null,
      "",
      "/shopping-list?prefillText=" + encodeURIComponent(text) + "&foo=bar",
    );
    const view = renderShopping({
      url: window.location.pathname + window.location.search,
      onWrite: (_p, b) => json(item({ label: String(b.label) })),
    });
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(document.querySelector("img")).toBeNull();
    await waitFor(() =>
      expect(view.router.state.location.search).toBe("?foo=bar"),
    );
    expect(window.location.search).not.toContain("prefillText");
    expect(
      view.fetchMock.mock.calls.every(
        ([, i]) => !i?.method || i.method === "GET",
      ),
    ).toBe(true);
    await user.click(screen.getByRole("button", { name: "Lưu vào danh sách" }));
    await waitFor(() =>
      expect(screen.queryByText(text)).not.toBeInTheDocument(),
    );
    expect(
      view.fetchMock.mock.calls.some(([, i]) =>
        String(i?.body).includes('"sourceKind":"PREFILL_DRAFT"'),
      ),
    ).toBe(true);
    view.unmount();
    renderShopping({ url: "/shopping-list?foo=bar" });
    expect(
      screen.queryByRole("button", { name: "Lưu vào danh sách" }),
    ).not.toBeInTheDocument();
  });
  it("consumes RAM once under StrictMode, discard never posts", async () => {
    setPendingPrefill("Nháp RAM");
    const user = userEvent.setup();
    const view = renderShopping();
    await user.click(await screen.findByRole("button", { name: "Bỏ" }));
    expect(screen.queryByText("Nháp RAM")).not.toBeInTheDocument();
    expect(
      view.fetchMock.mock.calls.every(
        ([, i]) => !i?.method || i.method === "GET",
      ),
    ).toBe(true);
    view.unmount();
    renderShopping();
    expect(screen.queryByText("Nháp RAM")).not.toBeInTheDocument();
  });
});
