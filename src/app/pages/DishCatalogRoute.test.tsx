import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonRes,
  makeCatalogDish,
  makeProfileBody,
} from "../../../test/dishCatalogTestHelpers";
import { createQueryClient } from "../queryClient";
import { appRoutes } from "../router";

function renderDishCatalogRoute(
  householdStatus: "ACTIVE" | "DELETION_PENDING",
) {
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
    if (url === "/api/v1/kitchen/profile") {
      return jsonRes(
        200,
        makeProfileBody({ favoriteDishIds: ["dish_seed_ca_kho"] }),
      );
    }
    return jsonRes(200, {
      catalogVersion: "v1",
      mainSeedCount: 1,
      dishes: [
        makeCatalogDish({
          id: "dish_seed_ca_kho",
          name: "Cá kho tộ",
          isFavorite: true,
        }),
      ],
      ingredients: [],
    });
  });

  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { retry: false, refetchOnWindowFocus: false },
  });
  const router = createMemoryRouter(appRoutes, {
    initialEntries: ["/dishes"],
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe("DishCatalogRoute qua appRoutes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("dựng màn K07 Sổ món với đúng một h1 và hiện nút đổi Món ruột ở ACTIVE", async () => {
    renderDishCatalogRoute("ACTIVE");
    expect(await screen.findByText("Cá kho tộ")).toBeInTheDocument();
    const h1s = screen.getAllByRole("heading", { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent("Sổ món");
    expect(
      screen.getByRole("button", { name: "Đã chọn món ruột: Cá kho tộ" }),
    ).toBeInTheDocument();
  });

  it("ẩn nút đổi Món ruột khi nhà đang ở trạng thái DELETION_PENDING", async () => {
    renderDishCatalogRoute("DELETION_PENDING");
    expect(await screen.findByText("Cá kho tộ")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Món ruột:/i }),
    ).not.toBeInTheDocument();
  });
});
