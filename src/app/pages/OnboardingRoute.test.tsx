import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonRes,
  makeSavedProfileBody,
} from "../../../test/onboardingTestHelpers";
import { createQueryClient } from "../queryClient";
import { appRoutes } from "../router";

function renderRoute(initialEntry: string) {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { retry: false, refetchOnWindowFocus: false },
  });
  const router = createMemoryRouter(appRoutes, {
    initialEntries: [initialEntry],
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router };
}

function spyOnboardingApi(onStatus: () => Response, onProfilePut?: () => void) {
  return vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/status") return onStatus();
      if (url === "/api/v1/kitchen/profile" && init?.method === "PUT") {
        onProfilePut?.();
        return jsonRes(200, makeSavedProfileBody());
      }
      if (url === "/api/v1/kitchen/profile")
        return jsonRes(200, { profile: null, favoriteDishIds: [] });
      if (url === "/api/v1/kitchen/member-preferences")
        return jsonRes(200, { members: [] });
      return jsonRes(200, {
        catalogVersion: "v1",
        mainSeedCount: 0,
        dishes: [],
        ingredients: [],
      });
    });
}
import { clearPendingPrefill } from "../../shared/utils/prefill/prefillHolder";

describe("OnboardingRoute qua appRoutes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearPendingPrefill();
  });

  it("đi từ /shopping-list?prefillText=... -> /onboarding -> Lưu -> về /shopping-list kèm nháp, URL sạch, không bị đẩy lại", async () => {
    let hasProfile = false;
    spyOnboardingApi(
      () =>
        jsonRes(200, {
          hasKitchenProfile: hasProfile,
          householdStatus: "ACTIVE",
          gateV1Level: 0,
          plannedDishCount: 0,
          openDefrostReminder: null,
        }),
      () => {
        hasProfile = true;
      },
    );

    const { router } = renderRoute("/shopping-list?prefillText=ca+chua");
    const saveBtn = await screen.findByRole("button", {
      name: "Lưu & Xem gợi ý món",
    });
    expect(router.state.location.pathname).toBe("/onboarding");

    const user = userEvent.setup();
    await user.click(saveBtn);

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/shopping-list");
    });
    expect(router.state.location.search).toBe("");
    expect(await screen.findByText("ca chua")).toBeInTheDocument();
    expect(router.state.location.state).toBeNull();

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(router.state.location.pathname).toBe("/shopping-list");
    expect(router.state.location.search).toBe("");
  });

  it("refresh status lỗi 503 sau khi lưu thành công vẫn điều hướng và không báo lưu lỗi", async () => {
    let statusCalls = 0;
    spyOnboardingApi(() => {
      statusCalls += 1;
      if (statusCalls === 1) {
        return jsonRes(200, {
          hasKitchenProfile: false,
          householdStatus: "ACTIVE",
          gateV1Level: 0,
          plannedDishCount: 0,
          openDefrostReminder: null,
        });
      }
      return jsonRes(503, {
        error: { code: "ERR_UNAVAILABLE", message: "Bảo trì" },
      });
    });

    const { router } = renderRoute("/onboarding");
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Lưu & Xem gợi ý món" }),
    );

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/planned-dishes");
    });
    expect(statusCalls).toBe(2);
  });
});
