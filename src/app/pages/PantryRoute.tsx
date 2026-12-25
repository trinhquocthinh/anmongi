import { useOutletContext } from "react-router";
import { PantryPage } from "../../features/pantry-lots/presentation/pages/PantryPage";
import { appHttpClient } from "../apiClient";
import type { AppShellOutletContext } from "../AppShell";

export function PantryRoute() {
  const { status } = useOutletContext<AppShellOutletContext>();
  return (
    <PantryPage
      request={appHttpClient}
      isReadOnly={status?.householdStatus === "DELETION_PENDING"}
    />
  );
}
