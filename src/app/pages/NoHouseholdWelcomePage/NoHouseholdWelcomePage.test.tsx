import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NoHouseholdWelcomePage } from "./index";

describe("NoHouseholdWelcomePage (K01)", () => {
  it("hiện hướng dẫn tạo nhà hoặc mở link mời, link Tạo nhà mới và nút Đăng xuất", () => {
    render(
      <NoHouseholdWelcomePage householdUrl="https://accounts.famizi.vn/household" />,
    );

    expect(screen.getByText(/accounts\.famizi\.vn\/i\//)).toBeInTheDocument();

    const createLink = screen.getByRole("link", { name: "Tạo nhà mới" });
    expect(createLink).toHaveAttribute(
      "href",
      "https://accounts.famizi.vn/household",
    );

    expect(
      screen.getByRole("button", { name: "Đăng xuất" }),
    ).toBeInTheDocument();
  });
});
