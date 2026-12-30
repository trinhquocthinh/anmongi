import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { createQueryClient } from "../src/app/queryClient";
import { appRoutes } from "../src/app/router";

export function statusBody(hasKitchenProfile = true) {
  return {
    hasKitchenProfile,
    householdStatus: "ACTIVE",
    gateV1Level: 0,
    plannedDishCount: 0,
    openDefrostReminder: null,
  };
}

export function renderAppAt(initialEntries: string[], disableRetry = false) {
  const queryClient = createQueryClient();
  if (disableRetry) {
    queryClient.setDefaultOptions({
      queries: { retry: false, refetchOnWindowFocus: false },
    });
  }
  const router = createMemoryRouter(appRoutes, { initialEntries });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, queryClient };
}
