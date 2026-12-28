import type { SuggestionItemDto } from "@trinhquocthinh/contracts";
import { useState } from "react";
import {
  findCookMethodLabel,
  getDishImageSrc,
  getDishRoleLabel,
} from "../../../domain/suggestionMeta";
import styles from "../plannedDishes.module.css";
import { PrepFitBadge, SuggestionDetails } from "../SuggestionDetails";

interface SuggestionCardProps {
  item: SuggestionItemDto;
  isReadOnly: boolean;
  isAddLocked: boolean;
  isAlreadyQueued: boolean;
  queueFullNoticeId: string | undefined;
  onAdd: (dishId: string, dishName: string) => void;
}

function CardPhoto({ dish }: { dish: SuggestionItemDto["dish"] }) {
  const [imgFailed, setImgFailed] = useState(false);
  const dishImageUrl =
    "imageUrl" in dish && typeof dish.imageUrl === "string"
      ? dish.imageUrl
      : null;
  const imageSrc = dishImageUrl ?? getDishImageSrc(dish.id);
  if (!imageSrc || imgFailed) return null;
  return (
    <div className={styles.cardMedia}>
      <img
        src={imageSrc}
        alt={dish.name}
        loading="lazy"
        decoding="async"
        className={styles.cardImage}
        onError={() => setImgFailed(true)}
      />
    </div>
  );
}

export function SuggestionCard({
  item,
  isReadOnly,
  isAddLocked,
  isAlreadyQueued,
  queueFullNoticeId,
  onAdd,
}: SuggestionCardProps) {
  const roleLabel = getDishRoleLabel(item.dish.role);
  const cookLabel = findCookMethodLabel(item.dish.cookMethod);
  const categoryText = cookLabel ? `${roleLabel} · ${cookLabel}` : roleLabel;
  const isBlocked = isAddLocked || isAlreadyQueued;

  return (
    <article className={styles.suggestionCard}>
      <CardPhoto dish={item.dish} />
      <div className={styles.cardInner}>
        <div className={styles.suggestionBody}>
          <div className={styles.metaRow}>
            <span className={styles.roleCookPill}>{categoryText}</span>
            <PrepFitBadge item={item} />
          </div>
          <h3 className={styles.suggestionTitle}>{item.dish.name}</h3>
          <SuggestionDetails item={item} hideInlineFitBadge />
        </div>
        {!isReadOnly ? (
          <button
            type="button"
            className={`${styles.addDishButton} ${isAlreadyQueued ? styles.addDishButtonAdded : ""} ${styles.controlLocked}`}
            aria-label={
              isAlreadyQueued
                ? `${item.dish.name} đã có trong Món sắp nấu`
                : `Thêm vào Món sắp nấu: ${item.dish.name}`
            }
            aria-disabled={isBlocked}
            aria-describedby={isAlreadyQueued ? undefined : queueFullNoticeId}
            onClick={() => {
              if (!isBlocked) onAdd(item.dish.id, item.dish.name);
            }}
          >
            {isAlreadyQueued
              ? "✓ Đã có trong Món sắp nấu"
              : "+ Thêm vào Món sắp nấu"}
          </button>
        ) : null}
      </div>
    </article>
  );
}
