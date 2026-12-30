import { StorePantrySheet } from "../../features/pantry-lots/presentation/components/StorePantrySheet";
import { VoiceCaptureSheet } from "../../features/pantry-lots/presentation/components/VoiceCaptureSheet";
import styles from "../AppShell.module.css";
import type { useQuickStore } from "./useQuickStore";

export function QuickStoreToast({ message }: { message: string | null }) {
  return message ? (
    <p role="status" className={styles.quickToast}>
      {message}
    </p>
  ) : null;
}

export function QuickStoreSheets({
  state,
}: {
  state: ReturnType<typeof useQuickStore>;
}) {
  return (
    <>
      <VoiceCaptureSheet
        open={state.step === "voice"}
        onClose={state.closeVoice}
        onSwitchToManual={state.switchToManual}
        onCaptured={state.captured}
      />
      <StorePantrySheet
        open={state.step === "store"}
        api={state.api}
        initialItems={state.items}
        onInitialItemsConsumed={state.consumed}
        onClose={state.closeStore}
        onStored={state.stored}
      />
    </>
  );
}
