import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonRes,
  makeDishesResponse,
  makePantryFetch,
  makeTestLot,
  renderPantryPage,
} from "../../../../../../test/pantryTestHelpers";

async function fillLot(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
) {
  await user.click(
    await screen.findByRole("button", { name: "+ Cất đồ vào tủ" }),
  );
  const dialog = await screen.findByRole("dialog");
  await user.type(within(dialog).getByLabelText(/Tên/), label);
  await user.click(within(dialog).getAllByRole("radio")[0]!);
  const submit = dialog.querySelector<HTMLButtonElement>(
    'button[type="submit"]',
  )!;
  return { dialog, submit };
}

describe("QuickAddLotSheet (A2 thử lại ổn định & A5 thông báo)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("lần 1 lỗi mạng khi dishes chưa tải xong, sau khi dishes tải xong bấm lại vẫn gửi y hệt body và clientCommandId cũ", async () => {
    const postBodies: Array<Record<string, unknown>> = [];
    let resolveDishes: ((res: Response) => void) | undefined;
    let postAttempt = 0;

    const fetchMock = makePantryFetch({
      onPost: (body) => {
        postBodies.push(body);
        postAttempt += 1;
        if (postAttempt === 1) throw new TypeError("Failed to fetch");
        return jsonRes(201, makeTestLot({ label: String(body.label) }));
      },
      onDishes: () =>
        new Promise<Response>((resolve) => {
          resolveDishes = resolve;
        }),
    });

    renderPantryPage(fetchMock);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "+ Cất đồ vào tủ" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Cất đồ vào tủ" });
    await user.type(
      within(dialog).getByLabelText("Tên nguyên liệu"),
      "Thịt heo",
    );
    await user.click(
      within(dialog).getByRole("radio", { name: /Thịt tươi, cá, hải sản/ }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Cất vào Bếp nhà" }),
    );
    expect(await within(dialog).findByRole("alert")).toBeInTheDocument();

    resolveDishes?.(jsonRes(200, makeDishesResponse()));
    await waitFor(() =>
      expect(dialog.querySelectorAll("datalist option")).toHaveLength(2),
    );

    await user.click(
      within(dialog).getByRole("button", { name: "Cất vào Bếp nhà" }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );

    expect(postBodies).toHaveLength(2);
    expect(postBodies[1]).toEqual(postBodies[0]);
  });

  it("xóa thông báo Đã cất khi mở lại bảng và hiện lại khi cất hai lô cùng tên liên tiếp", async () => {
    renderPantryPage(makePantryFetch());
    const user = userEvent.setup();

    for (let round = 0; round < 2; round += 1) {
      await user.click(
        await screen.findByRole("button", { name: "+ Cất đồ vào tủ" }),
      );
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      const dialog = screen.getByRole("dialog", { name: "Cất đồ vào tủ" });
      await user.type(
        within(dialog).getByLabelText("Tên nguyên liệu"),
        "Cà chua",
      );
      await user.click(within(dialog).getByRole("radio", { name: /Củ quả/ }));
      await user.click(
        within(dialog).getByRole("button", { name: "Cất vào Bếp nhà" }),
      );
      await waitFor(() =>
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
      );
      expect(screen.getByRole("status")).toHaveTextContent(
        "Đã cất Cà chua vào bếp nhà",
      );
    }
  });

  it("bỏ lỗi gửi cũ khi sửa ô bất kỳ", async () => {
    renderPantryPage(
      makePantryFetch({
        onPost: () => jsonRes(503, { error: { code: "ERR_UNAVAILABLE" } }),
      }),
    );
    const user = userEvent.setup();
    const { dialog, submit } = await fillLot(user, "Cá nục");
    await user.click(submit);
    expect(await within(dialog).findByRole("alert")).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/Tên/), "x");
    expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
  });

  it("không để lượt tải lô cũ đang bay che mất lô vừa cất", async () => {
    const savedLots = [makeTestLot()];
    const heldReads: Array<(res: Response) => void> = [];
    let isHolding = true;
    const baseFetch = makePantryFetch({
      onPost: (body) => {
        const lot = makeTestLot({
          id: "01955555-5555-7555-8555-555555555552",
          label: String(body.label),
        });
        savedLots.push(lot);
        return jsonRes(201, lot);
      },
    });
    renderPantryPage(
      vi.fn<typeof fetch>(async (input, init) => {
        const isLotsRead =
          String(input) === "/api/v1/kitchen/pantry-lots" &&
          init?.method !== "POST";
        if (!isLotsRead) return baseFetch(input, init);
        if (isHolding) {
          return new Promise<Response>((resolve) => heldReads.push(resolve));
        }
        return jsonRes(200, { lots: savedLots });
      }),
    );
    const staleResponse = jsonRes(200, { lots: [makeTestLot()] });
    await waitFor(() => expect(heldReads).toHaveLength(1));
    isHolding = false;

    const user = userEvent.setup();
    const { submit } = await fillLot(user, "Cá nục");
    await user.click(submit);
    await screen.findByText("Đã cất Cá nục vào bếp nhà");
    heldReads[0]?.(staleResponse);
    expect(await screen.findByText("Cá nục")).toBeInTheDocument();
  });

  it("tải lại danh sách lô khi gửi lỗi vì máy chủ có thể đã ghi", async () => {
    const fetchMock = makePantryFetch({
      onPost: () => jsonRes(503, { error: { code: "ERR_UNAVAILABLE" } }),
    });
    renderPantryPage(fetchMock);
    const countReads = () =>
      fetchMock.mock.calls.filter(
        ([url, init]) =>
          String(url) === "/api/v1/kitchen/pantry-lots" &&
          init?.method !== "POST",
      ).length;
    const user = userEvent.setup();
    const { submit } = await fillLot(user, "Cá nục");
    const readsBefore = countReads();
    await user.click(submit);
    await waitFor(() => expect(countReads()).toBeGreaterThan(readsBefore));
  });
});
