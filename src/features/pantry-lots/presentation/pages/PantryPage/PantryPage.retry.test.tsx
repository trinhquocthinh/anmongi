import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import {
  jsonRes,
  makePantryFetch,
  makeTestLot,
  renderPantryPage,
} from "../../../../../../test/pantryTestHelpers";

it("[SPEC-013] TC-154 lỗi mạng giữ giỏ và thử lại cùng body, chặn gửi kép", async () => {
  const bodies: Record<string, unknown>[] = [];
  renderPantryPage(
    makePantryFetch({
      onBatchPost: (body) => {
        bodies.push(body);
        if (bodies.length === 1) throw new TypeError("offline");
        return jsonRes(200, {
          createdLots: [makeTestLot()],
          openDefrostReminder: null,
        });
      },
    }),
  );
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", { name: "+ Cất đồ vào tủ" }),
  );
  const sheet = within(screen.getByRole("dialog"));
  await user.type(
    sheet.getByRole("textbox", { name: "Tên món cần cất" }),
    "ba rọi{Enter}",
  );
  await user.click(sheet.getByRole("button", { name: "Cất 1 món" }));
  expect(await sheet.findByRole("alert")).toBeInTheDocument();
  expect(sheet.getAllByRole("listitem")).toHaveLength(1);
  await user.dblClick(sheet.getByRole("button", { name: "Cất 1 món" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(bodies).toHaveLength(2);
  expect(bodies[1]).toEqual(bodies[0]);
  expect(screen.getByRole("status")).toHaveTextContent(
    "Đã cất 1 món vào bếp nhà",
  );
});

it("[SPEC-013] TC-154 sửa giỏ bỏ lỗi cũ, mở lại xóa thông báo kết quả", async () => {
  renderPantryPage(makePantryFetch());
  const user = userEvent.setup();
  for (let round = 0; round < 2; round++) {
    await user.click(
      await screen.findByRole("button", { name: "+ Cất đồ vào tủ" }),
    );
    const sheet = within(screen.getByRole("dialog"));
    expect(
      screen.queryByText("Đã cất 1 món vào bếp nhà"),
    ).not.toBeInTheDocument();
    await user.type(
      sheet.getByRole("textbox", { name: "Tên món cần cất" }),
      "cà chua{Enter}",
    );
    await user.click(sheet.getByRole("button", { name: "Cất 1 món" }));
    expect(
      await screen.findByText("Đã cất 1 món vào bếp nhà"),
    ).toBeInTheDocument();
  }
});

it("[SPEC-013] TC-155 thành công thông báo kèm nhắc rã đông từ máy chủ", async () => {
  renderPantryPage(
    makePantryFetch({
      onBatchPost: () =>
        jsonRes(200, {
          createdLots: [makeTestLot({ storageZone: "FREEZER" })],
          openDefrostReminder: {
            id: "01955555-5555-7555-8555-555555555551",
            plannedDishId: "01955555-5555-7555-8555-555555555552",
            plannedDishName: "Gà kho",
            frozenIngredientLabels: ["Đùi gà"],
            frozenLotTokens: [
              {
                lotId: "01955555-5555-7555-8555-555555555551",
                freezerGeneration: 0,
              },
            ],
            status: "OPEN",
            updatedAt: "2027-05-10T08:00:00Z",
          },
        }),
    }),
  );
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", { name: "+ Cất đồ vào tủ" }),
  );
  const sheet = within(screen.getByRole("dialog"));
  await user.type(
    sheet.getByRole("textbox", { name: "Tên món cần cất" }),
    "đùi gà{Enter}",
  );
  await user.click(sheet.getByRole("button", { name: "Cất 1 món" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "Đã cất 1 món vào bếp nhà · Nhắc rã đông Đùi gà cho món Gà kho",
  );
});

it("[SPEC-013] TC-154 sửa giỏ xóa lỗi gửi cũ và tải lại sau lỗi", async () => {
  const fetch = makePantryFetch({
    onBatchPost: () => jsonRes(503, { error: { code: "ERR_UNAVAILABLE" } }),
  });
  renderPantryPage(fetch);
  const reads = () =>
    fetch.mock.calls.filter(
      ([url]) => String(url) === "/api/v1/kitchen/pantry-lots",
    ).length;
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", { name: "+ Cất đồ vào tủ" }),
  );
  const sheet = within(screen.getByRole("dialog"));
  const input = sheet.getByRole("textbox", { name: "Tên món cần cất" });
  await user.type(input, "ba rọi{Enter}");
  const before = reads();
  await user.click(sheet.getByRole("button", { name: "Cất 1 món" }));
  expect(await sheet.findByRole("alert")).toBeInTheDocument();
  await waitFor(() => expect(reads()).toBeGreaterThan(before));
  await user.type(input, "cà chua");
  expect(sheet.queryByRole("alert")).not.toBeInTheDocument();
});

it("[SPEC-013] TC-154 không để lượt tải lô cũ đang bay che mất lô vừa cất", async () => {
  const savedLots = [makeTestLot()];
  const heldReads: Array<(res: Response) => void> = [];
  let isHolding = true;
  const baseFetch = makePantryFetch({
    onBatchPost: () => {
      const lot = makeTestLot({
        id: "01955555-5555-7555-8555-555555555552",
        label: "Cá nục",
      });
      savedLots.push(lot);
      return jsonRes(200, { createdLots: [lot], openDefrostReminder: null });
    },
  });
  renderPantryPage(
    vi.fn<typeof fetch>(async (input, init) => {
      if (String(input) !== "/api/v1/kitchen/pantry-lots")
        return baseFetch(input, init);
      if (isHolding)
        return new Promise<Response>((resolve) => heldReads.push(resolve));
      return jsonRes(200, { lots: savedLots });
    }),
  );
  await waitFor(() => expect(heldReads).toHaveLength(1));
  isHolding = false;
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", { name: "+ Cất đồ vào tủ" }),
  );
  const sheet = within(screen.getByRole("dialog"));
  await user.type(
    sheet.getByRole("textbox", { name: "Tên món cần cất" }),
    "cá nục{Enter}",
  );
  await user.click(sheet.getByRole("button", { name: "Cất 1 món" }));
  await screen.findByText("Đã cất 1 món vào bếp nhà");
  expect(await screen.findByText("Cá nục")).toBeInTheDocument();
  await act(async () => {
    heldReads[0]!(jsonRes(200, { lots: [makeTestLot()] }));
  });
  expect(screen.getByText("Cá nục")).toBeInTheDocument();
});
