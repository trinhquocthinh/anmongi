import { useOutletContext } from "react-router";
import { OnboardingPage } from "../../features/kitchen-onboarding/presentation/pages/OnboardingPage";
import { appHttpClient } from "../apiClient";
import type { AppShellOutletContext } from "../AppShell";

export function OnboardingRoute() {
  const { status } = useOutletContext<AppShellOutletContext>();
  return (
    <OnboardingPage
      request={appHttpClient}
      isReadOnly={status?.householdStatus === "DELETION_PENDING"}
    />
  );
}
