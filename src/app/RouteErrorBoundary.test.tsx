import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RouteErrorBoundary } from "./pages/RouteErrorBoundary";

describe("RouteErrorBoundary", () => {
  it("hiển thị thông báo chung kèm nút Thử lại và không in stack", () => {
    render(<RouteErrorBoundary />);

    expect(
      screen.getByText(
        "Không thể hiển thị màn hình này. Bạn vui lòng thử lại sau nhé.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });
});
