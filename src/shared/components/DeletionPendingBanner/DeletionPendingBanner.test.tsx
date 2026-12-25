import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DeletionPendingBanner } from "./index";

describe("DeletionPendingBanner (S53)", () => {
  it("hiển thị đúng thông báo chờ xóa, link quản lý nhà và không nhắc CSV", () => {
    render(
      <DeletionPendingBanner householdUrl="https://accounts.famizi.vn/household" />,
    );

    const banner = screen.getByRole("status");
    expect(banner).toHaveTextContent(
      "Nhà mình đang trong 7 ngày chờ xóa. Bếp nhà tạm khóa ghi mới; bạn vẫn xem được dữ liệu. Chủ nhà có thể hủy xóa tại trang quản lý nhà.",
    );
    expect(banner.textContent).not.toMatch(/csv/i);

    const link = screen.getByRole("link", { name: "Mở trang quản lý nhà" });
    expect(link).toHaveAttribute(
      "href",
      "https://accounts.famizi.vn/household",
    );
  });
});
