import type { CreatePantryLotBatchResponse } from "@trinhquocthinh/contracts";
import { useEffect, useMemo, useState } from "react";
import type { ParsedPantryItem } from "../../features/pantry-lots/domain/parsePantryText";
import { createPantryLotsApi } from "../../features/pantry-lots/infrastructure/pantryLotsApi";
import { appHttpClient } from "../apiClient";

export function useQuickStore() {
  const [step, setStep] = useState<"closed" | "voice" | "store">("closed");
  const [items, setItems] = useState<readonly ParsedPantryItem[] | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const api = useMemo(() => createPantryLotsApi(appHttpClient), []);

  const stored = (result: CreatePantryLotBatchResponse) => {
    setStep("closed");
    setItems(null);
    setToast(`Đã cất ${result.createdLots.length} món vào tủ lạnh`);
  };

  return {
    step,
    items,
    toast,
    setToast,
    api,
    stored,
    openVoice: () => setStep("voice"),
    closeVoice: () => setStep("closed"),
    switchToManual: () => setStep("store"),
    captured: (capturedItems: readonly ParsedPantryItem[]) => {
      setItems(capturedItems);
      setStep("store");
    },
    consumed: () => setItems(null),
    closeStore: () => {
      setStep("closed");
      setItems(null);
    },
  };
}

export function useQuickStoreToast({
  toast,
  setToast,
}: ReturnType<typeof useQuickStore>) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast, setToast]);
}
