import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import {
  makePantryFetch,
  renderPantryPage,
} from "../../../../../../test/pantryTestHelpers";

async function setup() {
  const fetch = makePantryFetch();
  renderPantryPage(fetch);
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", { name: "+ Cất đồ vào tủ" }),
  );
  const dialog = screen.getByRole("dialog", { name: "Cất đồ vào tủ" });
  const input = within(dialog).getByRole("textbox", {
    name: "Tên món cần cất",
  });
  return { fetch, user, dialog, input, sheet: within(dialog) };
}

it("[SPEC-013] TC-141 Enter thêm ba dòng, ngày nhắc, số món live và gửi batch", async () => {
  const { user, input, sheet } = await setup();
  await user.type(input, "nửa ký ba rọi, đùi gà, bó rau muống{Enter}");
  expect(input).toHaveValue("");
  expect(sheet.getAllByRole("listitem")).toHaveLength(3);
  expect(sheet.getAllByText(/Nhắc xem lại/)).toHaveLength(3);
  expect(sheet.getByText("3 món trong giỏ")).toHaveAttribute(
    "aria-live",
    "polite",
  );
  expect(
    sheet.getByText(
      "Chạm vào ô trên, rồi bấm micro trên bàn phím để đọc tên món",
    ),
  ).toBeInTheDocument();
  expect(sheet.queryByText(/Nhanh ≤ 10s|Hạn dùng/)).not.toBeInTheDocument();
  await user.click(sheet.getByRole("button", { name: "Cất 3 món" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "Đã cất 3 món vào bếp nhà",
  );
});

it("[SPEC-013] TC-144 món mơ hồ được focus và chọn gợi ý", async () => {
  const { user, input, sheet, fetch } = await setup();
  await user.type(input, "bo{Enter}");
  await user.click(sheet.getByRole("button", { name: "Còn 1 món cần chọn" }));
  expect(sheet.getByRole("listitem")).toHaveFocus();
  expect(fetch.mock.calls.some(([, init]) => init?.method === "POST")).toBe(
    false,
  );
  await user.click(
    within(sheet.getByRole("listitem")).getByRole("button", {
      name: "Thịt bò",
    }),
  );
  expect(sheet.getByRole("button", { name: "Cất 1 món" })).toBeInTheDocument();
  expect(sheet.getByRole("listitem")).toHaveTextContent("Thịt bò");
});

it("[SPEC-013] TC-145 tên lạ chọn loại và sửa ngay dưới dòng", async () => {
  const { user, input, sheet } = await setup();
  await user.type(input, "cháo gà{Enter}");
  const row = within(sheet.getByRole("listitem"));
  expect(row.getByText("Cần chọn loại")).toBeInTheDocument();
  await user.click(row.getByRole("button", { name: "Thịt tươi, cá, hải sản" }));
  await user.click(row.getByRole("button", { name: "Sửa Cháo gà" }));
  const name = row.getByRole("textbox", { name: "Tên món" });
  await user.clear(name);
  await user.tab();
  expect(row.getByRole("alert")).toHaveTextContent(
    "Tên món không được để trống",
  );
  await user.type(name, "Cháo nhà nấu");
  await user.tab();
  expect(row.queryByRole("alert")).not.toBeInTheDocument();
  expect(row.getByLabelText("Ngày in trên gói")).toHaveAttribute(
    "type",
    "date",
  );
});

it("[SPEC-013] TC-146 giải thích đồ khô và không thêm vào giỏ", async () => {
  const { user, input, sheet } = await setup();
  await user.type(input, "nước mắm, cà chua{Enter}");
  expect(
    sheet.getByText("Nước mắm là đồ khô nên không cần theo dõi trong tủ."),
  ).toBeInTheDocument();
  expect(sheet.getAllByRole("listitem")).toHaveLength(1);
});

it("[SPEC-013] TC-147 TC-148 giữ lựa chọn khi đổi loại và chạm lại bỏ dòng gõ tay", async () => {
  const { user, input, sheet } = await setup();
  await user.type(input, "ba rọi{Enter}");
  const pork = sheet.getByRole("button", { name: "Thịt ba chỉ" });
  expect(pork).toHaveAttribute("aria-pressed", "true");
  await user.click(sheet.getByRole("button", { name: "Củ quả" }));
  await user.click(sheet.getByRole("button", { name: "Cà chua" }));
  await user.click(
    sheet.getByRole("button", { name: "Thịt tươi, cá, hải sản" }),
  );
  expect(sheet.getByRole("button", { name: "Thịt ba chỉ" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await user.click(sheet.getByRole("button", { name: "Thịt ba chỉ" }));
  expect(sheet.getAllByRole("listitem")).toHaveLength(1);
});

it("[SPEC-013] TC-141 trùng, IME và chữ còn trong ô cần hai lần Cất", async () => {
  const { user, input, sheet, fetch } = await setup();
  await user.type(input, "ba rọi");
  fireEvent.keyDown(input, { key: "Enter", isComposing: true });
  expect(sheet.queryAllByRole("listitem")).toHaveLength(0);
  await user.click(sheet.getByRole("button", { name: "Cất 0 món" }));
  expect(sheet.getAllByRole("listitem")).toHaveLength(1);
  expect(fetch.mock.calls.some(([, init]) => init?.method === "POST")).toBe(
    false,
  );
  await user.type(input, "ba rọi{Enter}");
  expect(sheet.getByText("Ba rọi đã có trong giỏ")).toBeInTheDocument();
});

it("[SPEC-013] TC-149 đổi tên bằng Enter lưu dòng, đóng sửa và không gửi giỏ", async () => {
  const { user, input, sheet, fetch } = await setup();
  await user.type(input, "khoai tây{Enter}");
  const row = within(sheet.getByRole("listitem"));
  await user.click(row.getByRole("button", { name: "Sửa Khoai tây" }));
  const name = row.getByRole("textbox", { name: "Tên món" });
  await user.clear(name);
  await user.type(name, "Khoai nhà trồng{Enter}");
  expect(row.getByText("Khoai nhà trồng")).toBeInTheDocument();
  expect(
    row.queryByRole("textbox", { name: "Tên món" }),
  ).not.toBeInTheDocument();
  expect(sheet.getByRole("listitem")).toContainElement(
    document.activeElement as HTMLElement,
  );
  expect(fetch.mock.calls.some(([, init]) => init?.method === "POST")).toBe(
    false,
  );
});

it.each([
  ["", "Tên món không được để trống"],
  ["Đùi gà", "Tên món đã có trong giỏ"],
])(
  "[SPEC-013] TC-149 tên không hợp lệ %j + Enter giữ sửa và không POST",
  async (value, message) => {
    const { user, input, sheet, fetch } = await setup();
    await user.type(input, "khoai tây, đùi gà{Enter}");
    const row = within(sheet.getAllByRole("listitem")[0]!);
    await user.click(row.getByRole("button", { name: "Sửa Khoai tây" }));
    const name = row.getByRole("textbox", { name: "Tên món" });
    await user.clear(name);
    await user.type(name, `${value}{Enter}`);
    expect(row.getByRole("alert")).toHaveTextContent(message);
    expect(name).toBeInTheDocument();
    expect(fetch.mock.calls.some(([, init]) => init?.method === "POST")).toBe(
      false,
    );
  },
);

it.each(["Tên món", "Ngày in trên gói"])(
  "[SPEC-013] TC-149 Enter ở %s khi IME không lưu, đóng hay submit",
  async (label) => {
    const { user, input, sheet, fetch } = await setup();
    await user.type(input, "khoai tây{Enter}");
    const row = within(sheet.getByRole("listitem"));
    await user.click(row.getByRole("button", { name: "Sửa Khoai tây" }));
    const field = row.getByLabelText(label);
    if (label === "Tên món") {
      await user.clear(field);
      await user.type(field, "Khoai đang gõ");
    }
    const allowed = fireEvent.keyDown(field, {
      key: "Enter",
      isComposing: true,
    });
    expect(allowed).toBe(false);
    expect(row.getByRole("textbox", { name: "Tên món" })).toBeInTheDocument();
    expect(row.getByText("Khoai tây")).toBeInTheDocument();
    expect(row.queryByRole("alert")).not.toBeInTheDocument();
    expect(fetch.mock.calls.some(([, init]) => init?.method === "POST")).toBe(
      false,
    );
  },
);

it("[SPEC-013] TC-149 Enter ở ô ngày không gửi giỏ", async () => {
  const { user, input, sheet, fetch } = await setup();
  await user.type(input, "khoai tây{Enter}");
  const row = within(sheet.getByRole("listitem"));
  await user.click(row.getByRole("button", { name: "Sửa Khoai tây" }));
  await user.click(row.getByLabelText("Ngày in trên gói"));
  await user.keyboard("{Enter}");
  expect(row.getByLabelText("Ngày in trên gói")).toBeInTheDocument();
  expect(fetch.mock.calls.some(([, init]) => init?.method === "POST")).toBe(
    false,
  );
});
