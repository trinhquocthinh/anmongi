import type { SuggestionItemDto } from "@trinhquocthinh/contracts";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import {
  findCookMethodLabel,
  getDishRoleLabel,
} from "../../../domain/suggestionMeta";
import styles from "../plannedDishes.module.css";
import { SuggestionDetails } from "../SuggestionDetails";

interface SuggestionCardProps {
  item: SuggestionItemDto;
  isReadOnly: boolean;
  isAddLocked: boolean;
  queueFullNoticeId: string | undefined;
  onAdd: (dishId: string, dishName: string) => void;
}

export function SuggestionCard({
  item,
  isReadOnly,
  isAddLocked,
  queueFullNoticeId,
  onAdd,
}: SuggestionCardProps) {
  const cookLabel = findCookMethodLabel(item.dish.cookMethod);

  return (
    <article className={ui.card}>
      <h3 className={styles.dishTitle}>{item.dish.name}</h3>
      <div className={styles.metaRow}>
        <span className={ui.metaChip}>{getDishRoleLabel(item.dish.role)}</span>
        {cookLabel ? <span className={ui.metaChip}>{cookLabel}</span> : null}
      </div>
      <SuggestionDetails item={item} />
      {!isReadOnly ? (
        <button
          type="button"
          className={`${ui.secondaryControl} ${styles.controlLocked}`}
          aria-label={`Thêm vào Món sắp nấu: ${item.dish.name}`}
          aria-disabled={isAddLocked}
          aria-describedby={queueFullNoticeId}
          onClick={() => {
            if (!isAddLocked) onAdd(item.dish.id, item.dish.name);
          }}
        >
          + Thêm vào Món sắp nấu
        </button>
      ) : null}
    </article>
  );
}
