import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LogoutDialogContent } from "./LogoutDialogContent";

describe("K11 bảo vệ thao tác chưa gửi", () => {
  it("cảnh báo N>0 và có lựa chọn đồng bộ, hủy, xóa", () => {
    render(
      <LogoutDialogContent
        count={2}
        busy={false}
        onSync={vi.fn()}
        onLogout={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Đồng bộ ngay rồi đăng xuất" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Vẫn đăng xuất & xóa 2 thao tác" }),
    ).toBeEnabled();
    expect(screen.getByRole("button", { name: "Hủy" })).toBeEnabled();
    expect(screen.getByRole("alert")).toHaveTextContent("2 thao tác");
  });
});
