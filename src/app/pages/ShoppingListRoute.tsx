import { useOutletContext } from "react-router";
import { ShoppingListPage } from "../../features/shopping-list/presentation/pages/ShoppingListPage";
import { appHttpClient } from "../apiClient";
import type { AppShellOutletContext } from "../AppShell";
export function ShoppingListRoute() {
  const { status, isOnline } = useOutletContext<AppShellOutletContext>();
  return (
    <ShoppingListPage
      request={appHttpClient}
      isOnline={isOnline}
      isReadOnly={status?.householdStatus === "DELETION_PENDING"}
    />
  );
}
