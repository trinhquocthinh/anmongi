import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonResponse,
  makeCheckInPreview,
  PLANNED_ID_1,
} from "../../../test/checkInTestHelpers";
import { createQueryClient } from "../queryClient";
import { appRoutes } from "../router";

function renderCheckInRoute(householdStatus: "ACTIVE" | "DELETION_PENDING") {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url === "/api/v1/kitchen/status") {
      return jsonResponse(200, {
        hasKitchenProfile: true,
        householdStatus,
        gateV1Level: 0,
        plannedDishCount: 1,
        openDefrostReminder: null,
      });
    }
    if (url.endsWith("/check-in-preview")) {
      return jsonResponse(200, makeCheckInPreview());
    }
    return jsonResponse(200, { items: [], overflowCount: 0 });
  });

  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { retry: false, refetchOnWindowFocus: false },
  });
  const router = createMemoryRouter(appRoutes, {
    initialEntries: [`/check-in/${PLANNED_ID_1}`],
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe("CheckInRoute qua appRoutes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("router thật dẫn tới màn K05 Check-in thay vì trang tạm", async () => {
    renderCheckInRoute("ACTIVE");
    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Đã nấu xong Cá kho tộ?",
      }),
    ).toBeInTheDocument();
    const h1s = screen.getAllByRole("heading", { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent("Check-in");
  });

  it("hiện trạng thái chỉ đọc khi DELETION_PENDING", async () => {
    renderCheckInRoute("DELETION_PENDING");
    expect(
      await screen.findByRole("link", { name: /Hôm nay/i }),
    ).toHaveAttribute("href", "/today");
    expect(
      screen.queryByRole("button", { name: "Xong" }),
    ).not.toBeInTheDocument();
  });
});
