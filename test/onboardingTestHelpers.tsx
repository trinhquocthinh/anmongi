import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { OnboardingPage } from "../src/features/kitchen-onboarding/presentation/pages/OnboardingPage";
import { createHttpClient } from "../src/shared/api/httpClient";
import { KITCHEN_PROFILE_QUERY_KEY } from "../src/shared/constants/kitchenProfileQueryKey";

export const TEST_MEMBER_1 = "11111111-1111-4111-8111-111111111111";
export const TEST_MEMBER_2 = "22222222-2222-4222-8222-222222222222";
export const TEST_HOUSEHOLD_ID = "99999999-9999-4999-8999-999999999999";

export function jsonRes(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function makeTestMember(
  memberId: string,
  displayName: string,
  memberKind: "ACCOUNT" | "NON_ACCOUNT" = "ACCOUNT",
) {
  return {
    memberId,
    memberKind,
    displayName,
    prepTags: [] as string[],
    likedIngredientIds: [] as string[],
    likedCookMethods: [] as string[],
    dislikedIngredientIds: [] as string[],
    updatedAt: null as string | null,
  };
}

export function makeTestDish(id: string, name: string) {
  return {
    id,
    sourceType: "SEED",
    catalogVersion: "v1",
    name,
    role: "MAIN",
    regions: ["SOUTH"],
    cookMethod: "BRAISE",
    mainIngredientIds: ["ing_pork"],
    subIngredientIds: [],
    prepTags: [],
    prepAdjustments: [],
    isFavorite: false,
  };
}

export function makeSavedProfileBody(
  region = "MIXED",
  defaultServings = 2,
  favoriteDishIds: string[] = [],
) {
  return {
    profile: {
      householdId: TEST_HOUSEHOLD_ID,
      region,
      defaultServings,
      queueVersion: 1,
      updatedAt: "2026-12-25T10:00:00Z",
    },
    favoriteDishIds,
  };
}

export function renderOnboardingPage(
  fetchMock: typeof fetch,
  options: {
    isReadOnly?: boolean;
    initialPath?: string;
    cachedProfile?: unknown;
  } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  if (options.cachedProfile) {
    queryClient.setQueryData(KITCHEN_PROFILE_QUERY_KEY, options.cachedProfile);
  }
  const request = createHttpClient({ fetch: fetchMock });
  const isReadOnly = options.isReadOnly ?? false;
  const router = createMemoryRouter(
    [
      {
        path: "/onboarding",
        element: <OnboardingPage request={request} isReadOnly={isReadOnly} />,
      },
      {
        path: "/settings/kitchen-profile",
        element: <OnboardingPage request={request} isReadOnly={isReadOnly} />,
      },
      { path: "/today", element: <p>Hôm nay</p> },
      { path: "/planned-dishes", element: <p>Món sắp nấu</p> },
    ],
    { initialEntries: [options.initialPath ?? "/onboarding"] },
  );
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, queryClient };
}
