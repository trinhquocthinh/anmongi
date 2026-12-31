import { OfflineQueueNotice } from "../../../../../shared/components/OfflineQueueNotice";
import { useShoppingOverlay } from "./shoppingOffline";
import { useMemo, useState } from "react";
import type { HttpRequestFn } from "../../../../../shared/api/httpClient";
import {
  CardListSkeleton,
  InlineErrorAlert,
} from "../../../../../shared/components/QueryFeedback";
import { createPlannedDishesApi } from "../../../../planned-dishes/infrastructure/plannedDishesApi";
import { createShoppingListApi } from "../../../infrastructure/shoppingListApi";
import { useShoppingList } from "../../../application/useShoppingList";
import { PrefillDraftBanner } from "../../components/PrefillDraftBanner";
import { AddShoppingItemForm } from "../../components/AddShoppingItemForm";
import { StoreBoughtBatchSheet } from "../../components/StoreBoughtBatchSheet";
import { ShoppingListContent, ShoppingStoreBar } from "./ShoppingListContent";
import { ShoppingSwapSheet } from "./ShoppingSwapSheet";
import { useShoppingSwap } from "./useShoppingSwap";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import styles from "../../components/shoppingList.module.css";
export interface ShoppingListPageProps {
  request: HttpRequestFn;
  isReadOnly: boolean;
  isOnline: boolean;
}
function ShoppingFeedback({
  list,
  queue,
  notice,
}: {
  list: ReturnType<typeof useShoppingList>;
  queue: ReturnType<typeof useShoppingSwap>["queue"];
  notice: string | null;
}) {
  return (
    <>
      {notice && (
        <p role="status" className={ui.statusToast}>
          {notice}
        </p>
      )}
      {list.isLoading && (
        <CardListSkeleton count={2} label="Đang tải danh sách đi chợ" />
      )}
      {!!list.error && (
        <InlineErrorAlert
          error={list.error}
          onRetry={() => void list.retry()}
        />
      )}
      {!!queue.error && (
        <InlineErrorAlert
          error={queue.error}
          onRetry={() => void queue.refetch()}
        />
      )}
    </>
  );
}
export function ShoppingListPage({
  request,
  isReadOnly,
  isOnline,
}: ShoppingListPageProps) {
  const api = useMemo(() => createShoppingListApi(request), [request]);
  const plannedApi = useMemo(() => createPlannedDishesApi(request), [request]);
  const list = useShoppingList(api, { isReadOnly });
  const { swap, queue, notice } = useShoppingSwap(plannedApi);
  const [storeOpen, setStoreOpen] = useState(false);
  const overlay = useShoppingOverlay(list.data);
  const disabled = isReadOnly || list.isSubmitting;
  const bought = overlay.data.boughtPendingStore;
  return (
    <div className={styles.page}>
      <OfflineQueueNotice />
      <PrefillDraftBanner saveItem={list.addItem} disabled={disabled} />
      <AddShoppingItemForm
        onAdd={list.addItem}
        disabled={disabled}
        errorMessage={list.errorMessage}
      />
      <ShoppingFeedback
        list={list}
        queue={queue}
        notice={list.statusText ?? notice}
      />
      {(list.data || overlay.hasQueued) && (
        <ShoppingListContent
          data={overlay.data}
          pendingIds={overlay.pendingIds}
          localIds={overlay.localIds}
          deleteDisabled={!isOnline}
          disabled={disabled}
          plannedDishes={queue.data?.items ?? []}
          onBought={(id) => void list.markBought(id)}
          onDelete={(id) => void list.deleteItem(id)}
          onSwap={(dish) => {
            if (!disabled) swap.openSwap(dish);
          }}
        />
      )}
      <ShoppingStoreBar
        items={bought}
        disabled={disabled}
        onOpen={() => setStoreOpen(true)}
      />
      {storeOpen && (
        <StoreBoughtBatchSheet
          api={api}
          items={bought}
          isReadOnly={isReadOnly}
          onClose={() => setStoreOpen(false)}
        />
      )}
      <ShoppingSwapSheet swap={swap} disabled={isReadOnly} />
    </div>
  );
}
