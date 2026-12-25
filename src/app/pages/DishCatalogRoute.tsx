import { useOutletContext } from "react-router";
import { DishCatalogPage } from "../../features/dish-catalog/presentation/pages/DishCatalogPage";
import { appHttpClient } from "../apiClient";
import type { AppShellOutletContext } from "../AppShell";

export function DishCatalogRoute() {
  const { status } = useOutletContext<AppShellOutletContext>();
  return (
    <DishCatalogPage
      request={appHttpClient}
      isReadOnly={status?.householdStatus === "DELETION_PENDING"}
    />
  );
}
