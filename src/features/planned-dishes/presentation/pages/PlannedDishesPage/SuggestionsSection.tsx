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
import { DislikedToggle } from "../../components/SuggestionDetails";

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
  queuedDishIds: ReadonlySet<string>;
  queueFullNoticeId: string | undefined;
  onRoleChange: (role: SuggestionRoleFilter) => void;
  onToggleDisliked: (next: boolean) => void;
  onRetryLoad: () => void;
  onAddDish: (dishId: string, dishName: string) => void;
}

function InfoCircleIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={styles.disclaimerIcon}
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4m0-4h.01" />
    </svg>
  );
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
            className={`${styles.filterPill} ${selected ? styles.filterPillSelected : ""}`}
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

function SuggestionsListBody({
  items,
  isLoading,
  isReadOnly,
  isAddLocked,
  queuedDishIds,
  queueFullNoticeId,
  onAddDish,
}: {
  items: readonly SuggestionItemDto[] | null;
  isLoading: boolean;
  isReadOnly: boolean;
  isAddLocked: boolean;
  queuedDishIds: ReadonlySet<string>;
  queueFullNoticeId: string | undefined;
  onAddDish: (dishId: string, dishName: string) => void;
}) {
  if (isLoading) {
    return <CardListSkeleton count={3} label="Đang tải gợi ý món" />;
  }
  if (items === null) return null;
  if (items.length === 0) {
    return (
      <div className={styles.queueEmptyBox}>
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
          isAlreadyQueued={queuedDishIds.has(item.dish.id)}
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
        Gợi ý có lý do cho nhà mình
      </h2>
      <RoleFilterGroup role={props.role} onRoleChange={props.onRoleChange} />
      <div className={styles.disclaimerBar}>
        <InfoCircleIcon />
        <p className={`${ui.captionText} ${styles.disclaimer}`}>
          {ALLERGY_DISCLAIMER_TEXT}
        </p>
      </div>
      {props.actionError ? (
        <p
          role="alert"
          className={`${ui.actionAlert} ${styles.stickyActionAlert}`}
        >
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
        queuedDishIds={props.queuedDishIds}
        queueFullNoticeId={props.queueFullNoticeId}
        onAddDish={props.onAddDish}
      />
      {props.includeDisliked || (!props.isLoading && props.items !== null) ? (
        <DislikedToggle
          includeDisliked={props.includeDisliked}
          hiddenDislikedCount={props.hiddenDislikedCount}
          showLabel={`Hiện thêm ${props.hiddenDislikedCount} món có người không ăn`}
          onToggle={props.onToggleDisliked}
        />
      ) : null}
    </section>
  );
}
