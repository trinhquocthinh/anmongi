import { createBrowserRouter, Navigate, type RouteObject } from "react-router";
import { AppShell } from "./AppShell";
import { RouteErrorBoundary } from "./pages/RouteErrorBoundary";

async function loadScreenPlaceholder() {
  const { ScreenPlaceholder } = await import("./pages/ScreenPlaceholder");
  return { Component: ScreenPlaceholder };
}

async function loadSettingsPage() {
  const { SettingsPage } = await import("./pages/SettingsPage");
  return { Component: SettingsPage };
}

async function loadOnboardingRoute() {
  const { OnboardingRoute } = await import("./pages/OnboardingRoute");
  return { Component: OnboardingRoute };
}

async function loadNotFoundPage() {
  const { NotFoundPage } = await import("./pages/NotFoundPage");
  return { Component: NotFoundPage };
}

function EmptyHydrateFallback() {
  return null;
}

export const appRoutes: RouteObject[] = [
  {
    path: "/",
    element: <AppShell />,
    HydrateFallback: EmptyHydrateFallback,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <Navigate to="/today" replace /> },
      { path: "today", lazy: loadScreenPlaceholder },
      { path: "planned-dishes", lazy: loadScreenPlaceholder },
      { path: "pantry", lazy: loadScreenPlaceholder },
      { path: "shopping-list", lazy: loadScreenPlaceholder },
      { path: "settings", lazy: loadSettingsPage },
      { path: "settings/kitchen-profile", lazy: loadOnboardingRoute },
      { path: "onboarding", lazy: loadOnboardingRoute },
      { path: "dishes", lazy: loadScreenPlaceholder },
      { path: "check-in/:plannedDishId", lazy: loadScreenPlaceholder },
      { path: "capture/review", lazy: loadScreenPlaceholder },
      { path: "*", lazy: loadNotFoundPage },
    ],
  },
];

export function createAppRouter(routes: RouteObject[] = appRoutes) {
  return createBrowserRouter(routes);
}
