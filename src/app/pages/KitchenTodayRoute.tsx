import { useOutletContext } from "react-router";
import { KitchenTodayPage } from "../../features/kitchen-today/presentation/pages/KitchenTodayPage";
import { appHttpClient } from "../apiClient";
import type { AppShellOutletContext } from "../AppShell";

export function KitchenTodayRoute() {
  const { status } = useOutletContext<AppShellOutletContext>();
  return (
    <KitchenTodayPage
      request={appHttpClient}
      isReadOnly={status?.householdStatus === "DELETION_PENDING"}
    />
  );
}
