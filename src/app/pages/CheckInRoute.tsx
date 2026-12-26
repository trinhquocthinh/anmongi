import { useOutletContext } from "react-router";
import { CheckInPage } from "../../features/kitchen-checkin/presentation/pages/CheckInPage";
import { appHttpClient } from "../apiClient";
import type { AppShellOutletContext } from "../AppShell";

export function CheckInRoute() {
  const { status } = useOutletContext<AppShellOutletContext>();
  return (
    <CheckInPage
      request={appHttpClient}
      isReadOnly={status?.householdStatus === "DELETION_PENDING"}
    />
  );
}
