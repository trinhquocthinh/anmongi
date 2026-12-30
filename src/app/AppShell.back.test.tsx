import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createQueryClient } from "./queryClient";
import { appRoutes } from "./router";

function statusResponse(): Response {
  return Response.json({
    hasKitchenProfile: true,
    householdStatus: "ACTIVE",
    gateV1Level: 0,
    plannedDishCount: 0,
    openDefrostReminder: null,
  });
}

function renderAppAt(path: string) {
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router };
}

describe("AppShell: nút Quay lại", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("nút Quay lại đưa về /today khi mở /planned-dishes và về /pantry khi mở /dishes", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(statusResponse());
    const user = userEvent.setup();
    const { router } = renderAppAt("/planned-dishes");

    await user.click(await screen.findByRole("button", { name: "Hôm nay" }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/today");
    });

    await act(async () => {
      await router.navigate("/dishes");
    });
    await user.click(await screen.findByRole("button", { name: "Tủ lạnh" }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/pantry");
    });
  });

  it("ẩn sidebar, tab bar và nút Quay lại ở /onboarding; hiện nút Cài đặt ở /settings/kitchen-profile", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(statusResponse());
    const user = userEvent.setup();
    const { router } = renderAppAt("/onboarding");

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        "Thiết lập bếp",
      );
    });
    expect(
      screen.queryByRole("navigation", { name: "Điều hướng thanh bên" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Quay lại/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("switch", { name: /Chữ lớn/ })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Đăng xuất" }),
    ).toBeInTheDocument();

    await act(async () => {
      await router.navigate("/settings/kitchen-profile");
    });
    await user.click(await screen.findByRole("button", { name: "Cài đặt" }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/settings");
    });
  });
});
