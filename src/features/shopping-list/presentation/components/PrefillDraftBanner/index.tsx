import { useLayoutEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import { usePrefillDraft } from "../../../application/usePrefillDraft";
import type {
  AddShoppingItemDraft,
  SupplyNeedDto,
} from "../../../domain/shoppingListTypes";
import { PANTRY_INPUT_PRIVACY_HINT } from "../../../../../shared/constants/pantryLabels";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import styles from "../shoppingList.module.css";
export function PrefillDraftBanner({
  saveItem,
  disabled,
}: {
  saveItem: (draft: AddShoppingItemDraft) => Promise<SupplyNeedDto | null>;
  disabled: boolean;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const draft = usePrefillDraft({
    search: location.search,
    saveItem,
    isReadOnly: disabled,
  });
  useLayoutEffect(() => {
    const params = new URLSearchParams(location.search);
    if (!params.has("prefillText")) return;
    params.delete("prefillText");
    void navigate(
      {
        pathname: location.pathname,
        search: params.toString() ? `?${params}` : "",
        hash: location.hash,
      },
      { replace: true, state: window.history.state?.usr ?? null },
    );
  }, [location.pathname, location.search, location.hash, navigate]);
  if (!draft.draftText) return null;
  return (
    <section aria-label="Bản nháp đi chợ" className={styles.draftBanner}>
      <p className={styles.draftText}>{draft.draftText}</p>
      <p className={ui.captionText}>{PANTRY_INPUT_PRIVACY_HINT}</p>
      <div className={styles.controls}>
        <button
          type="button"
          className={ui.primaryButton}
          disabled={disabled}
          onClick={() => void draft.saveDraft()}
        >
          Lưu vào danh sách
        </button>
        <button
          type="button"
          className={ui.secondaryControl}
          disabled={disabled}
          onClick={draft.dismissDraft}
        >
          Bỏ
        </button>
      </div>
    </section>
  );
}
