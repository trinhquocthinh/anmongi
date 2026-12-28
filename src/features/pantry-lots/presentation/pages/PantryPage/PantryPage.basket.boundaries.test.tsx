import { fireEvent, screen, within } from "@testing-library/react";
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

it("[SPEC-013] TC-153 đầy giỏ báo đúng số món chưa thêm", async () => {
  const { input, sheet } = await setup();
  for (let i = 0; i < 53; i++) {
    fireEvent.change(input, {
      target: {
        value: `Món riêng ${String.fromCharCode(97 + Math.floor(i / 26))}${String.fromCharCode(97 + (i % 26))}`,
      },
    });
    fireEvent.keyDown(input, { key: "Enter" });
  }
  expect(sheet.getAllByRole("listitem")).toHaveLength(50);
  fireEvent.change(input, {
    target: { value: "Món khác A, Món khác B, Món khác C" },
  });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(
    sheet.getByText("Giỏ đã đầy, còn 3 món chưa thêm"),
  ).toBeInTheDocument();
});

it("[SPEC-013] TC-141 đóng giỏ năm món cần xác nhận và ở lại giữ nguyên", async () => {
  const { user, input, sheet } = await setup();
  await user.type(input, "ba rọi, đùi gà, rau muống, cà chua, cà rốt{Enter}");
  await user.click(sheet.getByRole("button", { name: "Đóng" }));
  expect(sheet.getByText("Bỏ 5 món trong giỏ?")).toBeInTheDocument();
  await user.click(sheet.getByRole("button", { name: "Ở lại" }));
  expect(sheet.getAllByRole("listitem")).toHaveLength(5);
  await user.click(sheet.getByRole("button", { name: "Đóng" }));
  await user.click(sheet.getByRole("button", { name: "Bỏ giỏ" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("[SPEC-013] TC-149 TC-150 TC-151 sửa tên rồi đổi ngăn giữ tên và ngày in trên gói", async () => {
  const { user, input, sheet } = await setup();
  await user.type(input, "khoai tây{Enter}");
  const row = within(sheet.getByRole("listitem"));
  await user.click(row.getByRole("button", { name: "Sửa Khoai tây" }));
  const name = row.getByRole("textbox", { name: "Tên món" });
  await user.clear(name);
  await user.type(name, "Khoai nhà trồng");
  await user.click(row.getByRole("button", { name: "Ngăn mát" }));
  expect(row.getByText("Khoai nhà trồng")).toBeInTheDocument();
  fireEvent.change(row.getByLabelText("Ngày in trên gói"), {
    target: { value: "2027-05-15" },
  });
  expect(row.getByText(/Nhắc xem lại 15\/05/)).toBeInTheDocument();
});

it("[SPEC-013] TC-141 giỏ trống đóng ngay và trả focus kể cả ô còn chữ", async () => {
  const { user, input, sheet } = await setup();
  await user.type(input, "cà chua");
  await user.click(sheet.getByRole("button", { name: "Đóng" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "+ Cất đồ vào tủ" })).toHaveFocus();
});

it("[SPEC-013] TC-144 đang sửa mà chọn món gợi ý thì tên món vừa chọn được giữ", async () => {
  const { user, input, sheet } = await setup();
  await user.type(input, "bo{Enter}");
  const line = sheet.getByRole("listitem");
  const row = within(line);
  await user.click(row.getByRole("button", { name: "Sửa Bo" }));
  await user.click(row.getByRole("button", { name: "Thịt bò" }));
  expect(row.queryByRole("textbox", { name: "Tên món" })).toBeNull();
  expect(line).toHaveFocus();
  await user.click(row.getByRole("button", { name: "Sửa Thịt bò" }));
  await user.click(row.getByRole("button", { name: "Xong" }));
  expect(row.getByText("Thịt bò")).toBeInTheDocument();
});
