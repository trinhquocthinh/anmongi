import { OfflinePendingBadge } from "../../../../../shared/components/OfflineQueueNotice";
import type { ShoppingListResponse } from "../../../domain/shoppingListTypes";
import { SHOPPING_AISLE_ORDER } from "../../../domain/shoppingAisles";
import {
  ShoppingAisleGroup,
  type ShoppingRowActions,
} from "../../components/ShoppingAisleGroup";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import styles from "../../components/shoppingList.module.css";
function ShoppingBand({
  title,
  items,
  ...actions
}: ShoppingRowActions & {
  title: string;
  items: ShoppingListResponse["toBuy"];
}) {
  if (!Object.values(items).some((rows) => rows.length)) return null;
  return (
    <section className={styles.band} aria-label={title}>
      <h2>{title}</h2>
      {SHOPPING_AISLE_ORDER.map((aisle) => (
        <ShoppingAisleGroup
          key={aisle}
          aisle={aisle}
          items={items[aisle].filter((i) => i.status === "OPEN")}
          {...actions}
        />
      ))}
    </section>
  );
}
function EmptyShoppingList() {
  return (
    <div className={styles.empty}>
      <svg
        aria-hidden="true"
        width="88"
        height="88"
        viewBox="0 0 96 96"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
      >
        <path d="M15 23h10l10 40h40l9-29H29M40 34l8-17 10 17" />
        <circle cx="41" cy="76" r="4" />
        <circle cx="70" cy="76" r="4" />
      </svg>
      <p>
        Danh sách đi chợ đang trống — chọn món ở 'Món sắp nấu' hoặc gõ thêm đồ
        cần mua ở trên nhé.
      </p>
    </div>
  );
}
export function ShoppingListContent({
  data,
  ...actions
}: ShoppingRowActions & { data: ShoppingListResponse }) {
  const empty =
    !Object.values(data.toBuy).some((rows) => rows.length) &&
    !Object.values(data.inStockCheck).some((rows) => rows.length) &&
    !data.boughtPendingStore.length;
  return (
    <div className={styles.columns}>
      <div className={styles.band}>
        {empty && <EmptyShoppingList />}
        <ShoppingBand title="Cần mua" items={data.toBuy} {...actions} />
        <ShoppingBand
          title="Nhà còn, kiểm tra đủ không"
          items={data.inStockCheck}
          {...actions}
        />
      </div>
      {!!data.boughtPendingStore.length && (
        <section className={ui.card} aria-label="Đã mua gần đây">
          <h2>Đã mua gần đây</h2>
          <ul className={styles.list}>
            {data.boughtPendingStore.map((item) => (
              <li className={styles.boughtRow} key={item.id}>
                <span aria-hidden="true">✓ </span>
                {item.label}
                {actions.pendingIds?.has(item.id) && <OfflinePendingBadge />}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function ShoppingStoreBar({
  items,
  disabled,
  onOpen,
}: {
  items: ShoppingListResponse["boughtPendingStore"];
  disabled: boolean;
  onOpen: () => void;
}) {
  const count = items.filter(
    (i) => i.isStorableCategory && !i.storedLotId,
  ).length;
  if (!count) return null;
  return (
    <div className={styles.storeBar}>
      <button
        type="button"
        className={ui.primaryButton}
        disabled={disabled}
        onClick={onOpen}
      >
        Cất tất cả vào Tủ lạnh ({count})
      </button>
    </div>
  );
}
