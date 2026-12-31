import { useState, type Dispatch, type SetStateAction } from "react";
import type { SupplyNeedDto } from "@trinhquocthinh/contracts";
import { BottomSheet } from "../../../../../shared/components/BottomSheet";
import { PANTRY_DISCLAIMER_TEXT } from "../../../../../shared/constants/pantryLabels";
import type { ShoppingListApi } from "../../../application/shoppingListPort";
import { useStoreFromBought } from "../../../application/useStoreFromBought";
import {
  createStoreBoughtDraft,
  splitStoreBoughtDraft,
  toggleStoreBoughtRow,
  validateStoreBoughtDraft,
  type StoreBoughtDraft,
} from "../../../domain/storeBoughtDraft";
import { StoreBoughtRow } from "./StoreBoughtRow";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import styles from "../shoppingList.module.css";
function StoreDraftRows({
  draft,
  disabled,
  setDraft,
}: {
  draft: StoreBoughtDraft;
  disabled: boolean;
  setDraft: Dispatch<SetStateAction<StoreBoughtDraft>>;
}) {
  const { storableRows, manualRows } = splitStoreBoughtDraft(draft);
  const rows = (items: StoreBoughtDraft) =>
    items.map((row) => (
      <StoreBoughtRow
        key={row.supplyNeedId}
        row={row}
        disabled={disabled}
        setDraft={setDraft}
        onToggle={() =>
          setDraft((d) => toggleStoreBoughtRow(d, row.supplyNeedId))
        }
      />
    ));
  return (
    <>
      <p className={ui.captionText}>{PANTRY_DISCLAIMER_TEXT}</p>
      <ul className={styles.list}>{rows(storableRows)}</ul>
      {!!manualRows.length && (
        <details>
          <summary className={styles.summary}>Mục chưa có nhóm</summary>
          <ul className={styles.list}>{rows(manualRows)}</ul>
        </details>
      )}
    </>
  );
}
export function StoreBoughtBatchSheet({
  api,
  items,
  isReadOnly,
  onClose,
}: {
  api: ShoppingListApi;
  items: readonly SupplyNeedDto[];
  isReadOnly: boolean;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<StoreBoughtDraft>(() =>
    createStoreBoughtDraft(items),
  );
  const store = useStoreFromBought(api, { isReadOnly });
  // Rows stored or removed elsewhere drop out once the list refreshes.
  const liveDraft = draft.filter((row) =>
    items.some((item) => item.id === row.supplyNeedId && !item.storedLotId),
  );
  const count = liveDraft.filter((row) => row.selected).length;
  const disabled = isReadOnly || store.isSubmitting;
  const submit = async () => {
    if (await store.submitStoreFromBought(liveDraft)) onClose();
  };
  return (
    <BottomSheet
      open
      title="Cất vào Tủ lạnh để nhớ dùng"
      preventClose={store.isSubmitting}
      onClose={onClose}
    >
      <div className={styles.band}>
        <StoreDraftRows
          draft={liveDraft}
          disabled={disabled}
          setDraft={setDraft}
        />
        {store.errorMessage && (
          <p role="alert" className={ui.actionAlert}>
            ⚠ {store.errorMessage}
          </p>
        )}
        <button
          type="button"
          data-autofocus
          className={ui.primaryButton}
          disabled={disabled || !validateStoreBoughtDraft(liveDraft).canSubmit}
          onClick={() => void submit()}
        >
          {store.isSubmitting ? "Đang cất…" : `Cất ${count} món vào Tủ lạnh`}
        </button>
      </div>
    </BottomSheet>
  );
}
