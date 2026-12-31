import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  emptyShopping,
  item,
  json,
  renderShopping,
} from "./shoppingUiTestHelpers";
import { KITCHEN_STATUS_QUERY_KEY } from "../src/shared/constants/kitchenStatusQueryKey";
const bought = item({ status: "BOUGHT" });
const manual = item({
  id: "55555555-5555-4555-8555-555555555555",
  label: "Đồ tự ghi",
  status: "BOUGHT",
  isStorableCategory: false,
  defaultCategoryCode: null,
  defaultStorageZone: null,
  defaultLotSize: null,
});
async function openBatch(
  onWrite?: NonNullable<Parameters<typeof renderShopping>[0]>["onWrite"],
) {
  const view = renderShopping({
    data: { ...emptyShopping, boughtPendingStore: [bought, manual] },
    ...(onWrite ? { onWrite } : {}),
  });
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", { name: "Cất tất cả vào Tủ lạnh (1)" }),
  );
  const dialog = await screen.findByRole("dialog", {
    name: "Cất vào Tủ lạnh để nhớ dùng",
  });
  return { ...view, user, dialog };
}
describe("K08a batch store", () => {
  it("preselects storable, displays review date, switches zone/size; manual requires explicit category", async () => {
    const { user, dialog } = await openBatch();
    const scope = within(dialog);
    expect(scope.getByRole("checkbox", { name: "Cất Cá lóc" })).toBeChecked();
    expect(scope.getByText(/Mốc kiểm tra \d{2}\/\d{2}/)).toBeInTheDocument();
    await user.click(scope.getByRole("button", { name: "Ngăn đông" }));
    expect(scope.getByRole("button", { name: "Ngăn đông" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(scope.getByRole("button", { name: "Nhiều bữa" }));
    expect(scope.getByRole("button", { name: "Nhiều bữa" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const details = dialog.querySelector("details");
    expect(details).not.toHaveAttribute("open");
    await user.click(scope.getByText("Mục chưa có nhóm"));
    await user.click(scope.getByRole("checkbox", { name: "Cất Đồ tự ghi" }));
    expect(
      scope.getByRole("button", { name: "Cất 2 món vào Tủ lạnh" }),
    ).toBeDisabled();
    expect(scope.getByText(/Chọn nhóm để cất/)).toBeInTheDocument();
    await user.selectOptions(
      scope.getByRole("combobox", { name: "Nhóm của Đồ tự ghi" }),
      "LEAFY_VEG_TOFU",
    );
    expect(
      scope.getByRole("button", { name: "Cất 2 món vào Tủ lạnh" }),
    ).toBeEnabled();
  });
  it("handles already stored inline and preserves choices", async () => {
    const { user, dialog } = await openBatch(() =>
      json(
        {
          error: {
            code: "ERR_BOUGHT_ITEM_ALREADY_STORED",
            message: "Mục đã mua này đã được cất vào Tủ lạnh trước đó.",
          },
        },
        409,
      ),
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Cất 1 món vào Tủ lạnh" }),
    );
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Mục đã mua này đã được cất vào Tủ lạnh trước đó.",
    );
    expect(
      within(dialog).getByRole("checkbox", { name: "Cất Cá lóc" }),
    ).toBeChecked();
  });
  it("sends overrides, shows pending then closes and invalidates pantry/status on success", async () => {
    let resolve!: (response: Response) => void;
    const { user, dialog, client, fetchMock } = await openBatch(
      () =>
        new Promise<Response>((r) => {
          resolve = r;
        }),
    );
    const invalidate = vi.spyOn(client, "invalidateQueries");
    await user.click(within(dialog).getByRole("button", { name: "Ngăn đông" }));
    await user.click(
      within(dialog).getByRole("button", { name: "Cất 1 món vào Tủ lạnh" }),
    );
    expect(
      within(dialog).getByRole("button", { name: "Đang cất…" }),
    ).toBeDisabled();
    resolve(json({ createdLots: [], openDefrostReminder: null }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: KITCHEN_STATUS_QUERY_KEY,
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["kitchen", "pantry-lots"],
    });
    expect(
      fetchMock.mock.calls.some(([, i]) =>
        String(i?.body).includes('"storageZoneOverride":"FREEZER"'),
      ),
    ).toBe(true);
  });
});
