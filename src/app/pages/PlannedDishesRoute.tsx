import { useOutletContext } from "react-router";
import { PlannedDishesPage } from "../../features/planned-dishes/presentation/pages/PlannedDishesPage";
import { appHttpClient } from "../apiClient";
import type { AppShellOutletContext } from "../AppShell";

export function PlannedDishesRoute() {
  const { status } = useOutletContext<AppShellOutletContext>();
  return (
    <PlannedDishesPage
      request={appHttpClient}
      isReadOnly={status?.householdStatus === "DELETION_PENDING"}
    />
  );
}
