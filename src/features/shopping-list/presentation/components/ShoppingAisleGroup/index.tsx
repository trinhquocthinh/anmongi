import { OfflinePendingBadge } from "../../../../../shared/components/OfflineQueueNotice";
import type {
  PlannedDishDto,
  ShoppingAisle,
  SupplyNeedDto,
} from "@trinhquocthinh/contracts";
import { SHOPPING_AISLE_LABELS } from "../../../domain/shoppingAisles";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import styles from "../shoppingList.module.css";
export interface ShoppingRowActions {
  disabled: boolean;
  deleteDisabled?: boolean;
  pendingIds?: ReadonlySet<string>;
  localIds?: ReadonlySet<string>;
  plannedDishes: readonly PlannedDishDto[];
  onBought: (id: string) => void;
  onDelete: (id: string) => void;
  onSwap: (dish: PlannedDishDto) => void;
}
function ShoppingRowLabel({ item }: { item: SupplyNeedDto }) {
  return (
    <>
      <strong>{item.label}</strong>
      {item.totalServingsForMain !== null && (
        <p className={ui.captionText}>{item.totalServingsForMain} phần</p>
      )}
      {item.pantryStockBadge !== "NONE" && (
        <p className={ui.metaChip}>
          {item.pantryStockBadge === "IN_STOCK"
            ? "Nhà đang có"
            : "Chưa rõ, kiểm tra ở nhà"}
        </p>
      )}
    </>
  );
}
function ShoppingRow({
  item,
  ...actions
}: ShoppingRowActions & { item: SupplyNeedDto }) {
  const refs = item.sourceRefs.filter((ref) => ref.kind === "PLANNED_DISH");
  const dishes = [
    ...new Map(refs.map((ref) => [ref.plannedDishId, ref])).values(),
  ];
  return (
    <li className={styles.row}>
      <label className={styles.checkboxTarget}>
        <input
          type="checkbox"
          aria-label={`Đã mua ${item.label}`}
          disabled={actions.disabled || actions.localIds?.has(item.id)}
          checked={false}
          onChange={() => actions.onBought(item.id)}
        />
      </label>
      <div className={styles.rowContent}>
        <ShoppingRowLabel item={item} />
        {actions.pendingIds?.has(item.id) && <OfflinePendingBadge />}
        {dishes.map((ref) => {
          const dish = actions.plannedDishes.find(
            (d) => d.id === ref.plannedDishId,
          );
          return (
            <div key={ref.plannedDishId} className={styles.relatedDish}>
              <span className={ui.captionText}>{ref.dishName}</span>
              <button
                type="button"
                className={ui.secondaryControl}
                disabled={actions.disabled || !dish}
                onClick={() => dish && actions.onSwap(dish)}
              >
                {dishes.length > 1 ? `Đổi món ${ref.dishName}` : "Đổi món"}
              </button>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        className={ui.secondaryControl}
        aria-label={`Xóa ${item.label}`}
        disabled={
          actions.disabled ||
          actions.deleteDisabled ||
          actions.localIds?.has(item.id)
        }
        onClick={() => actions.onDelete(item.id)}
      >
        Xóa
      </button>
    </li>
  );
}
export function ShoppingAisleGroup({
  aisle,
  items,
  ...actions
}: ShoppingRowActions & {
  aisle: ShoppingAisle;
  items: readonly SupplyNeedDto[];
}) {
  if (!items.length) return null;
  return (
    <section className={ui.card}>
      <h3 className={styles.aisleTitle}>{SHOPPING_AISLE_LABELS[aisle]}</h3>
      <ul className={styles.list}>
        {items.map((item) => (
          <ShoppingRow key={item.id} item={item} {...actions} />
        ))}
      </ul>
    </section>
  );
}
