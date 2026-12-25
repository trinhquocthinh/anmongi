import type { SuggestionItemDto } from "@trinhquocthinh/contracts";
import { useId } from "react";
import {
  CardListSkeleton,
  InlineErrorAlert,
} from "../../../../../shared/components/QueryFeedback";
import { ALLERGY_DISCLAIMER_TEXT } from "../../../../../shared/constants/allergyDisclaimer";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import {
  SUGGESTION_ROLE_OPTIONS,
  type SuggestionRoleFilter,
} from "../../../domain/suggestionMeta";
import styles from "../../components/plannedDishes.module.css";
import { SuggestionCard } from "../../components/SuggestionCard";

interface SuggestionsSectionProps {
  role: SuggestionRoleFilter;
  includeDisliked: boolean;
  items: readonly SuggestionItemDto[] | null;
  hiddenDislikedCount: number;
  isLoading: boolean;
  loadError: unknown;
  actionError: string | null;
  isReadOnly: boolean;
  isAddLocked: boolean;
  queueFullNoticeId: string | undefined;
  onRoleChange: (role: SuggestionRoleFilter) => void;
  onToggleDisliked: (next: boolean) => void;
  onRetryLoad: () => void;
  onAddDish: (dishId: string, dishName: string) => void;
}

function RoleFilterGroup({
  role,
  onRoleChange,
}: {
  role: SuggestionRoleFilter;
  onRoleChange: (role: SuggestionRoleFilter) => void;
}) {
  const groupName = useId();
  return (
    <div
      role="radiogroup"
      aria-label="Lọc theo vai món"
      className={styles.filterGroup}
    >
      {SUGGESTION_ROLE_OPTIONS.map((option) => {
        const selected = role === option.value;
        return (
          <label
            key={option.value}
            className={`${ui.chip} ${selected ? ui.chipSelected : ""}`}
          >
            <input
              type="radio"
              name={groupName}
              value={option.value}
              checked={selected}
              className={ui.srOnlyRadio}
              onChange={() => onRoleChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        );
      })}
    </div>
  );
}

function DislikedToggle({
  includeDisliked,
  hiddenDislikedCount,
  onToggle,
}: {
  includeDisliked: boolean;
  hiddenDislikedCount: number;
  onToggle: (next: boolean) => void;
}) {
  if (includeDisliked) {
    return (
      <button
        type="button"
        className={ui.secondaryControl}
        onClick={() => onToggle(false)}
      >
        Ẩn món có người không ăn
      </button>
    );
  }
  if (hiddenDislikedCount <= 0) return null;
  return (
    <button
      type="button"
      className={ui.secondaryControl}
      onClick={() => onToggle(true)}
    >
      {`Hiện thêm ${hiddenDislikedCount} món có người không ăn`}
    </button>
  );
}

function SuggestionsListBody({
  items,
  isLoading,
  isReadOnly,
  isAddLocked,
  queueFullNoticeId,
  onAddDish,
}: {
  items: readonly SuggestionItemDto[] | null;
  isLoading: boolean;
  isReadOnly: boolean;
  isAddLocked: boolean;
  queueFullNoticeId: string | undefined;
  onAddDish: (dishId: string, dishName: string) => void;
}) {
  if (isLoading) {
    return <CardListSkeleton count={3} label="Đang tải gợi ý món" />;
  }
  if (items === null) return null;
  if (items.length === 0) {
    return (
      <div className={ui.card}>
        <p className={styles.emptyText}>Chưa có món phù hợp bộ lọc này.</p>
      </div>
    );
  }
  return (
    <div className={styles.cardList}>
      {items.map((item) => (
        <SuggestionCard
          key={item.dish.id}
          item={item}
          isReadOnly={isReadOnly}
          isAddLocked={isAddLocked}
          queueFullNoticeId={queueFullNoticeId}
          onAdd={onAddDish}
        />
      ))}
    </div>
  );
}

export function SuggestionsSection(props: SuggestionsSectionProps) {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className={`${styles.section} ${styles.suggestionsCol}`}
    >
      <h2 id={headingId} className={styles.sectionHeading}>
        Gợi ý món cho nhà mình
      </h2>
      <p className={`${ui.captionText} ${styles.disclaimer}`}>
        {ALLERGY_DISCLAIMER_TEXT}
      </p>
      <RoleFilterGroup role={props.role} onRoleChange={props.onRoleChange} />
      {props.actionError ? (
        <p role="alert" className={ui.actionAlert}>
          {props.actionError}
        </p>
      ) : null}
      {props.loadError ? (
        <InlineErrorAlert error={props.loadError} onRetry={props.onRetryLoad} />
      ) : null}
      <SuggestionsListBody
        items={props.items}
        isLoading={props.isLoading}
        isReadOnly={props.isReadOnly}
        isAddLocked={props.isAddLocked}
        queueFullNoticeId={props.queueFullNoticeId}
        onAddDish={props.onAddDish}
      />
      {props.includeDisliked || (!props.isLoading && props.items !== null) ? (
        <DislikedToggle
          includeDisliked={props.includeDisliked}
          hiddenDislikedCount={props.hiddenDislikedCount}
          onToggle={props.onToggleDisliked}
        />
      ) : null}
    </section>
  );
}
