import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonRes,
  makeDishesResponse,
  makeTestLot,
} from "../../../test/pantryTestHelpers";
import { createQueryClient } from "../queryClient";
import { appRoutes } from "../router";

function renderPantryRoute(householdStatus: "ACTIVE" | "DELETION_PENDING") {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url === "/api/v1/kitchen/status") {
      return jsonRes(200, {
        hasKitchenProfile: true,
        householdStatus,
        gateV1Level: 0,
        plannedDishCount: 0,
        openDefrostReminder: null,
      });
    }
    if (url === "/api/v1/kitchen/pantry-lots") {
      return jsonRes(200, { lots: [makeTestLot({ label: "Thịt ba chỉ" })] });
    }
    if (url === "/api/v1/kitchen/use-soon") {
      return jsonRes(200, { items: [], overflowCount: 0 });
    }
    return jsonRes(200, makeDishesResponse());
  });

  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { retry: false, refetchOnWindowFocus: false },
  });
  const router = createMemoryRouter(appRoutes, {
    initialEntries: ["/pantry"],
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe("PantryRoute qua appRoutes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("dựng màn K06 Bếp nhà với đúng một h1 và hiện nút Cất đồ ở trạng thái ACTIVE", async () => {
    renderPantryRoute("ACTIVE");
    expect(await screen.findByText("Thịt ba chỉ")).toBeInTheDocument();
    const h1s = screen.getAllByRole("heading", { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent("Bếp nhà");
    expect(
      screen.getByRole("button", { name: "+ Cất đồ vào tủ" }),
    ).toBeInTheDocument();
  });

  it("ẩn nút cất đồ khi nhà đang ở trạng thái DELETION_PENDING", async () => {
    renderPantryRoute("DELETION_PENDING");
    expect(await screen.findByText("Thịt ba chỉ")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /\+ Cất đồ/ }),
    ).not.toBeInTheDocument();
  });
});
