import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonRes,
  makePantryFetch,
  makeTestLot,
  renderPantryPage,
} from "../../../../../../test/pantryTestHelpers";

const makeBaseFetch = (
  onPost?: (body: Record<string, unknown>) => Promise<Response> | Response,
) => makePantryFetch(onPost ? { onPost } : {});

describe("QuickAddLotSheet (K06a Cất đồ vào tủ)", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("mở bảng focus ô tên, không có ô gram/số lượng, cập nhật mốc kiểm tra dự kiến theo ngăn và ngày in", async () => {
    vi.setSystemTime(new Date("2026-12-25T10:00:00Z"));
    renderPantryPage(makeBaseFetch());
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "+ Cất đồ vào tủ" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Cất đồ vào tủ" });
    const nameInput = within(dialog).getByLabelText("Tên nguyên liệu");
    expect(nameInput).toHaveFocus();
    expect(dialog.querySelector('input[type="number"]')).toBeNull();
    expect(
      within(dialog).queryByLabelText(/gram|khối lượng|số lượng/i),
    ).not.toBeInTheDocument();

    // Chưa chọn sẵn nhóm nào
    const radios = within(dialog).getAllByRole("radio");
    const categoryRadio = within(dialog).getByRole("radio", {
      name: /Thịt tươi, cá, hải sản/,
    });
    expect(categoryRadio).not.toBeChecked();
    expect(radios.length).toBeGreaterThan(6);

    await user.click(categoryRadio);
    expect(
      within(dialog).getByRole("radio", { name: "Ngăn mát" }),
    ).toBeChecked();
    expect(within(dialog).getByRole("radio", { name: "1 bữa" })).toBeChecked();
    expect(
      within(dialog).getByText("Mốc kiểm tra dự kiến: 27/12"),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("radio", { name: "Ngăn đông" }));
    expect(
      within(dialog).getByText("Mốc kiểm tra dự kiến: 08/01"),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("radio", { name: "Bên ngoài" }));
    expect(
      within(dialog).getByText("Mốc kiểm tra dự kiến: 27/12"),
    ).toBeInTheDocument();

    const expiryInput = within(dialog).getByLabelText("Ngày in trên bao bì");
    await user.type(expiryInput, "2027-01-20");
    expect(
      within(dialog).getByText("Mốc kiểm tra dự kiến: 20/01"),
    ).toBeInTheDocument();
  });

  it("bấm đôi chỉ gửi 1 lần, giữ dữ liệu và dùng lại clientCommandId khi thử lại cùng nội dung", async () => {
    const postBodies: Array<Record<string, unknown>> = [];
    let attempt = 0;
    let resolveFirst: ((res: Response) => void) | undefined;

    const fetchMock = makeBaseFetch((body) => {
      postBodies.push(body);
      attempt += 1;
      if (attempt === 1) {
        return new Promise<Response>((resolve) => {
          resolveFirst = resolve;
        });
      }
      return jsonRes(201, makeTestLot({ label: String(body.label) }));
    });

    renderPantryPage(fetchMock);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "+ Cất đồ vào tủ" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Cất đồ vào tủ" });

    await user.type(
      within(dialog).getByLabelText("Tên nguyên liệu"),
      "  thịt heo  ",
    );
    await user.click(
      within(dialog).getByRole("radio", { name: /Thịt tươi, cá, hải sản/ }),
    );

    const submitBtn = within(dialog).getByRole("button", {
      name: "Cất vào Bếp nhà",
    });
    await user.dblClick(submitBtn);
    expect(postBodies).toHaveLength(1);
    expect(postBodies[0]?.ingredientId).toBe("ing_pork");

    resolveFirst?.(
      jsonRes(503, { error: { code: "ERR_UNAVAILABLE", message: "Bảo trì" } }),
    );
    expect(await within(dialog).findByRole("alert")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Tên nguyên liệu")).toHaveValue(
      "  thịt heo  ",
    );

    await user.click(
      within(dialog).getByRole("button", { name: "Cất vào Bếp nhà" }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(postBodies).toHaveLength(2);
    expect(postBodies[1]?.clientCommandId).toBe(postBodies[0]?.clientCommandId);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Đã cất thịt heo vào bếp nhà",
    );
  });

  it("hiện lỗi 422 đúng vị trí dưới nhóm bảo quản và nhóm ngăn với aria-describedby", async () => {
    let attempt = 0;
    const fetchMock = makeBaseFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return jsonRes(422, {
          error: {
            code: "ERR_INVALID_SHELF_LIFE_CATEGORY",
            message: "Nhóm không hợp lệ",
          },
        });
      }
      return jsonRes(422, {
        error: {
          code: "ERR_INVALID_STORAGE_ZONE",
          message: "Ngăn không hợp lệ",
        },
      });
    });

    renderPantryPage(fetchMock);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "+ Cất đồ vào tủ" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Cất đồ vào tủ" });

    // Thiếu tên -> báo lỗi dưới ô tên, focus ô tên, không gọi POST
    await user.click(
      within(dialog).getByRole("button", { name: "Cất vào Bếp nhà" }),
    );
    expect(within(dialog).getByLabelText("Tên nguyên liệu")).toHaveFocus();

    await user.type(
      within(dialog).getByLabelText("Tên nguyên liệu"),
      "Nấm hương",
    );
    await user.click(
      within(dialog).getByRole("radio", { name: /Rau ăn lá, nấm/ }),
    );

    await user.click(
      within(dialog).getByRole("button", { name: "Cất vào Bếp nhà" }),
    );
    const catError = await within(dialog).findByRole("alert");
    expect(catError).toHaveTextContent(/nhóm đồ có hạn/);
    const catGroup = within(dialog).getByRole("group", {
      name: /Nhóm bảo quản/i,
    });
    expect(catGroup).toHaveAttribute("aria-describedby", catError.id);

    await user.click(
      within(dialog).getByRole("button", { name: "Cất vào Bếp nhà" }),
    );
    const zoneError = await within(dialog).findByRole("alert");
    expect(zoneError).toHaveTextContent(/ngăn mát, ngăn đông hoặc bên ngoài/);
    const zoneGroup = within(dialog).getByRole("group", {
      name: /Vị trí cất/i,
    });
    expect(zoneGroup).toHaveAttribute("aria-describedby", zoneError.id);
  });
});
