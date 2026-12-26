import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonResponse,
  makeDish,
  makeQueue,
  makeSuggestionItem,
  makeSuggestionResponse,
} from "../../../test/plannedDishesTestHelpers";
import { createQueryClient } from "../queryClient";
import { appRoutes } from "../router";

function renderPlannedDishesRoute(
  householdStatus: "ACTIVE" | "DELETION_PENDING",
) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url === "/api/v1/kitchen/status") {
      return jsonResponse(200, {
        hasKitchenProfile: true,
        householdStatus,
        gateV1Level: 0,
        plannedDishCount: 0,
        openDefrostReminder: null,
      });
    }
    if (url.startsWith("/api/v1/kitchen/planned-dishes")) {
      return jsonResponse(200, makeQueue());
    }
    return jsonResponse(
      200,
      makeSuggestionResponse({
        items: [makeSuggestionItem({ dish: makeDish({ name: "Cá kho tộ" }) })],
      }),
    );
  });

  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { retry: false, refetchOnWindowFocus: false },
  });
  const router = createMemoryRouter(appRoutes, {
    initialEntries: ["/planned-dishes"],
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe("PlannedDishesRoute qua appRoutes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("mở màn K04 Món sắp nấu với đúng một h1 và hiện nút thêm ở ACTIVE", async () => {
    renderPlannedDishesRoute("ACTIVE");
    expect(await screen.findByText("Cá kho tộ")).toBeInTheDocument();
    const h1s = screen.getAllByRole("heading", { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent("Món sắp nấu");
    expect(
      screen.getByRole("button", { name: "Thêm vào Món sắp nấu: Cá kho tộ" }),
    ).toBeInTheDocument();
  });

  it("ẩn nút thêm khi nhà đang ở trạng thái DELETION_PENDING", async () => {
    renderPlannedDishesRoute("DELETION_PENDING");
    expect(await screen.findByText("Cá kho tộ")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Thêm Cá kho tộ/i }),
    ).not.toBeInTheDocument();
  });
});
