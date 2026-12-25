import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { BottomSheet } from "./index";

function SheetHarness({ removeOpenerOnClose = false }) {
  const [open, setOpen] = useState(false);
  const [showOpener, setShowOpener] = useState(true);

  return (
    <div>
      {showOpener ? (
        <button type="button" onClick={() => setOpen(true)}>
          Mở bảng
        </button>
      ) : (
        <button type="button">Nút thay thế</button>
      )}
      <BottomSheet
        open={open}
        title="Bảng mẫu"
        onClose={() => {
          if (removeOpenerOnClose) setShowOpener(false);
          setOpen(false);
        }}
      >
        <input aria-label="Ô nhập" />
      </BottomSheet>
    </div>
  );
}

describe("BottomSheet", () => {
  it("trả focus về nút đã mở khi đóng bằng phím Esc và nút Đóng", async () => {
    render(<SheetHarness />);
    const user = userEvent.setup();
    const opener = screen.getByRole("button", { name: "Mở bảng" });

    await user.click(opener);
    expect(
      screen.getByRole("dialog", { name: "Bảng mẫu" }),
    ).toBeInTheDocument();
    await user.click(screen.getByLabelText("Ô nhập"));
    expect(screen.getByLabelText("Ô nhập")).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();

    await user.click(opener);
    await user.click(screen.getByRole("button", { name: "Đóng" }));
    expect(opener).toHaveFocus();
  });

  it("không lỗi khi nút mở không còn trong DOM lúc đóng", async () => {
    render(<SheetHarness removeOpenerOnClose />);
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Mở bảng" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
