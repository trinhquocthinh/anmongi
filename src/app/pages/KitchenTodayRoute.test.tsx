import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonResponse,
  makeDefrostReminder,
  makePlannedDish,
  makeQueue,
} from "../../../test/kitchenTodayTestHelpers";
import { createQueryClient } from "../queryClient";
import { appRoutes } from "../router";

function renderKitchenTodayRoute(
  householdStatus: "ACTIVE" | "DELETION_PENDING",
) {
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
    if (url === "/api/v1/kitchen/defrost-reminder") {
      return jsonResponse(200, { reminder: makeDefrostReminder() });
    }
    if (url === "/api/v1/kitchen/planned-dishes") {
      return jsonResponse(200, makeQueue({ items: [makePlannedDish()] }));
    }
    return jsonResponse(200, { items: [], overflowCount: 0 });
  });

  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { retry: false, refetchOnWindowFocus: false },
  });
  const router = createMemoryRouter(appRoutes, {
    initialEntries: ["/today"],
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe("KitchenTodayRoute qua appRoutes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("mở màn K03 Hôm nay với đúng một h1 và hiện thẻ rã đông ở ACTIVE", async () => {
    renderKitchenTodayRoute("ACTIVE");
    expect(
      await screen.findByRole("button", { name: "Đã lấy ra rã đông" }),
    ).toBeInTheDocument();
    const h1s = screen.getAllByRole("heading", { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent("Hôm nay");
  });

  it("ẩn thẻ rã đông và ẩn Check-in khi DELETION_PENDING", async () => {
    renderKitchenTodayRoute("DELETION_PENDING");
    expect(await screen.findByText("Cá kho tộ")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Đã lấy ra rã đông" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Check-in đã nấu" }),
    ).not.toBeInTheDocument();
  });
});
