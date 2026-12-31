import { useLayoutEffect, useRef, useState } from "react";
import type { SupplyNeedDto } from "@trinhquocthinh/contracts";
import { clearPrefillFromHistory } from "../../../shared/utils/prefill/prefillHistory";
import {
  clearPendingPrefill,
  peekPendingPrefill,
  setPendingPrefill,
} from "../../../shared/utils/prefill/prefillHolder";
import { cleanPrefillText } from "../domain/cleanPrefillText";
import type { AddShoppingItemDraft } from "../domain/shoppingListTypes";

interface PrefillDraftOptions {
  search: string;
  saveItem: (draft: AddShoppingItemDraft) => Promise<SupplyNeedDto | null>;
  isReadOnly?: boolean;
}
function readDraft(search: string): string | null {
  const query = new URLSearchParams(search).get("prefillText");
  // Idempotent, so safe inside render under StrictMode.
  if (query !== null) setPendingPrefill(cleanPrefillText(query));
  return peekPendingPrefill();
}
export function usePrefillDraft({
  search,
  saveItem,
  isReadOnly = false,
}: PrefillDraftOptions) {
  const [draftText, setDraftText] = useState(() => readDraft(search));
  const [seenSearch, setSeenSearch] = useState(search);
  if (search !== seenSearch) {
    setSeenSearch(search);
    if (new URLSearchParams(search).has("prefillText"))
      setDraftText(readDraft(search));
  }
  useLayoutEffect(() => {
    clearPrefillFromHistory();
  }, [search]);
  const saving = useRef(false);
  const saveDraft = async () => {
    if (!draftText || isReadOnly || saving.current) return null;
    saving.current = true;
    try {
      const saved = await saveItem({
        label: draftText,
        sourceKind: "PREFILL_DRAFT",
        aisle: "OTHER",
      });
      if (saved) {
        // A newer link may have replaced the draft while this one was saving.
        if (peekPendingPrefill() === draftText) clearPendingPrefill();
        setDraftText(peekPendingPrefill());
      }
      return saved;
    } finally {
      saving.current = false;
    }
  };
  const dismissDraft = () => {
    if (isReadOnly) return;
    clearPendingPrefill();
    setDraftText(null);
  };
  return { draftText, saveDraft, dismissDraft };
}
