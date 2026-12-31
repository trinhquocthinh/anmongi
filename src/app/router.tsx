import {
  createBrowserRouter,
  Navigate,
  Outlet,
  ScrollRestoration,
  useOutletContext,
  type RouteObject,
} from "react-router";
import { AppShell } from "./AppShell";
import { RouteErrorBoundary } from "./pages/RouteErrorBoundary";

async function loadCaptureReview() {
  const { OfflineRejectedDrawer } =
    await import("../shared/components/OfflineRejectedDrawer");
  return { Component: OfflineRejectedDrawer };
}

async function loadSettingsPage() {
  const { SettingsPage } = await import("./pages/SettingsPage");
  return { Component: SettingsPage };
}

async function loadOnboardingRoute() {
  const { OnboardingRoute } = await import("./pages/OnboardingRoute");
  return { Component: OnboardingRoute };
}

async function loadPantryRoute() {
  const { PantryRoute } = await import("./pages/PantryRoute");
  return { Component: PantryRoute };
}

async function loadDishCatalogRoute() {
  const { DishCatalogRoute } = await import("./pages/DishCatalogRoute");
  return { Component: DishCatalogRoute };
}

async function loadKitchenTodayRoute() {
  const { KitchenTodayRoute } = await import("./pages/KitchenTodayRoute");
  return { Component: KitchenTodayRoute };
}

async function loadPlannedDishesRoute() {
  const { PlannedDishesRoute } = await import("./pages/PlannedDishesRoute");
  return { Component: PlannedDishesRoute };
}

async function loadShoppingListRoute() {
  const { ShoppingListRoute } = await import("./pages/ShoppingListRoute");
  return { Component: ShoppingListRoute };
}

async function loadNotFoundPage() {
  const { NotFoundPage } = await import("./pages/NotFoundPage");
  return { Component: NotFoundPage };
}

function EmptyHydrateFallback() {
  return null;
}

function ScreenLayout() {
  const context = useOutletContext();
  return (
    <>
      <Outlet context={context} />
      {/* Màn mới mở từ đầu trang; bấm Quay lại thì về đúng chỗ đang xem */}
      <ScrollRestoration />
    </>
  );
}

export const appRoutes: RouteObject[] = [
  {
    path: "/",
    element: <AppShell />,
    HydrateFallback: EmptyHydrateFallback,
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        element: <ScreenLayout />,
        errorElement: <RouteErrorBoundary inShell />,
        children: [
          { index: true, element: <Navigate to="/today" replace /> },
          { path: "today", lazy: loadKitchenTodayRoute },
          { path: "planned-dishes", lazy: loadPlannedDishesRoute },
          { path: "pantry", lazy: loadPantryRoute },
          { path: "shopping-list", lazy: loadShoppingListRoute },
          { path: "settings", lazy: loadSettingsPage },
          { path: "settings/kitchen-profile", lazy: loadOnboardingRoute },
          { path: "onboarding", lazy: loadOnboardingRoute },
          { path: "dishes", lazy: loadDishCatalogRoute },
          { path: "capture/review", lazy: loadCaptureReview },
          { path: "*", lazy: loadNotFoundPage },
        ],
      },
    ],
  },
];

export function createAppRouter(routes: RouteObject[] = appRoutes) {
  return createBrowserRouter(routes);
}
