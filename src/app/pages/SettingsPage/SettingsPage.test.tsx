import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createQueryClient } from "../../queryClient";
import { appRoutes } from "../../router";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderSettings() {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { retry: false, refetchOnWindowFocus: false },
  });
  const router = createMemoryRouter(appRoutes, {
    initialEntries: ["/settings"],
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router };
}

describe("SettingsPage (K10)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    document.documentElement.removeAttribute("data-text-size");
  });

  it("hiển thị đủ 3 nhóm h2, các link, dòng chữ không link và đồng bộ công tắc Chữ lớn với Sidebar", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse(200, {
        hasKitchenProfile: true,
        householdStatus: "ACTIVE",
        gateV1Level: 0,
        plannedDishCount: 0,
        openDefrostReminder: null,
      }),
    );

    renderSettings();

    const headings = await screen.findAllByRole("heading", { level: 2 });
    expect(headings.map((heading) => heading.textContent)).toEqual([
      "Trên anmongi",
      "Nhà & dữ liệu chung",
      "Phiên đăng nhập",
    ]);

    expect(
      screen.getByRole("link", { name: "Hồ sơ bếp & Sở thích thành viên" }),
    ).toHaveAttribute("href", "/settings/kitchen-profile");

    expect(
      screen.getByRole("link", { name: "Thành viên & Lời mời" }),
    ).toHaveAttribute("href", "https://accounts-sit.toniboy.io.vn/household");

    expect(screen.getByText("Gói dịch vụ")).toBeInTheDocument();
    expect(screen.getByText("Miễn phí")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Gói dịch vụ/ }),
    ).not.toBeInTheDocument();

    expect(screen.getByRole("link", { name: "Xóa nhà" })).toHaveAttribute(
      "href",
      "https://accounts-sit.toniboy.io.vn/household",
    );

    expect(
      screen.getByText("Tải dữ liệu CSV và xóa tài khoản"),
    ).toBeInTheDocument();
    expect(screen.getByText("Chưa mở")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Tải dữ liệu CSV/ }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Đăng xuất khỏi anmongi" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Đăng xuất khỏi toàn bộ famizi" }),
    ).toHaveAttribute("href", "https://accounts-sit.toniboy.io.vn/logout");

    const switches = screen.getAllByRole("switch", { name: /Chữ lớn/ });
    expect(switches).toHaveLength(2);
    expect(switches[0]).toHaveAttribute("aria-checked", "false");
    expect(switches[1]).toHaveAttribute("aria-checked", "false");

    const user = userEvent.setup();
    await user.click(switches[1]!);

    await waitFor(() => {
      expect(document.documentElement.getAttribute("data-text-size")).toBe(
        "large",
      );
    });
    expect(switches[0]).toHaveAttribute("aria-checked", "true");
    expect(switches[1]).toHaveAttribute("aria-checked", "true");
  });
});
