import type {
  CookMethod,
  IngredientDto,
  MemberPreferenceDto,
  PrepTag,
} from "@trinhquocthinh/contracts";
import {
  COOK_METHOD_OPTIONS,
  PREP_TAG_OPTIONS,
} from "../../../../../shared/constants/dishLabels";
import { ALLERGY_DISCLAIMER_TEXT } from "../../../../../shared/constants/allergyDisclaimer";
import { CollapsibleChipGroup } from "../CollapsibleChipGroup";
import styles from "../onboarding.module.css";

interface MemberPreferencePickerError {
  message: string;
  canReload?: boolean | undefined;
}

export interface MemberPreferencePickerProps {
  member: MemberPreferenceDto;
  ingredients: readonly IngredientDto[];
  isDisabled: boolean;
  showDisclaimer?: boolean;
  embedded?: boolean;
  error?: MemberPreferencePickerError | null;
  onTogglePrepTag: (memberId: string, tag: PrepTag) => void;
  onToggleCookMethod: (memberId: string, method: CookMethod) => void;
  onToggleLikedIngredient: (memberId: string, ingredientId: string) => void;
  onToggleDislikedIngredient: (memberId: string, ingredientId: string) => void;
  onReload?: (() => void) | undefined;
}

function ToggleChipGroup<T extends string>({
  label,
  options,
  selectedValues,
  isDisabled,
  onToggle,
}: {
  label: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  selectedValues: readonly T[];
  isDisabled: boolean;
  onToggle: (value: T) => void;
}) {
  return (
    <div className={styles.group}>
      <p className={styles.groupLabel}>{label}</p>
      <div className={styles.chipList} role="group" aria-label={label}>
        {options.map((opt) => {
          const selected = selectedValues.includes(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={selected}
              disabled={isDisabled}
              className={
                selected ? `${styles.chip} ${styles.chipSelected}` : styles.chip
              }
              onClick={() => onToggle(opt.value)}
            >
              {selected ? <span aria-hidden="true">✓</span> : null}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MemberErrorAlert({
  error,
  onReload,
}: {
  error: MemberPreferencePickerError;
  onReload?: (() => void) | undefined;
}) {
  return (
    <div role="alert" className={styles.alertMessage}>
      <span>{error.message}</span>
      {error.canReload && onReload ? (
        <button
          type="button"
          className={styles.reloadButton}
          onClick={onReload}
        >
          Tải lại
        </button>
      ) : null}
    </div>
  );
}

function MemberIngredientGroups({
  member,
  ingredients,
  isDisabled,
  onToggleLikedIngredient,
  onToggleDislikedIngredient,
}: Pick<
  MemberPreferencePickerProps,
  | "member"
  | "ingredients"
  | "isDisabled"
  | "onToggleLikedIngredient"
  | "onToggleDislikedIngredient"
>) {
  const likedOptions = ingredients.map((item) => ({
    id: item.id,
    label: item.name,
    disabled: member.dislikedIngredientIds.includes(item.id),
  }));
  const dislikedOptions = ingredients.map((item) => ({
    id: item.id,
    label: item.name,
    disabled: member.likedIngredientIds.includes(item.id),
  }));
  return (
    <div className={styles.collapsibleGrid}>
      <CollapsibleChipGroup
        title="Thích"
        selectedIds={member.likedIngredientIds}
        options={likedOptions}
        isDisabled={isDisabled}
        onToggle={(id) => onToggleLikedIngredient(member.memberId, id)}
      />
      <CollapsibleChipGroup
        title="Không ăn"
        selectedIds={member.dislikedIngredientIds}
        options={dislikedOptions}
        isDisabled={isDisabled}
        onToggle={(id) => onToggleDislikedIngredient(member.memberId, id)}
      />
    </div>
  );
}

export function MemberPreferencePicker({
  member,
  ingredients,
  isDisabled,
  showDisclaimer = true,
  embedded = false,
  error,
  onTogglePrepTag,
  onToggleCookMethod,
  onToggleLikedIngredient,
  onToggleDislikedIngredient,
  onReload,
}: MemberPreferencePickerProps) {
  return (
    <article className={embedded ? styles.memberEmbedded : styles.card}>
      {showDisclaimer ? (
        <p className={styles.disclaimer}>{ALLERGY_DISCLAIMER_TEXT}</p>
      ) : null}
      {!embedded ? (
        <h3 className={styles.memberName}>{member.displayName}</h3>
      ) : null}
      <ToggleChipGroup
        label="Cách nêm nếm / chế biến"
        options={PREP_TAG_OPTIONS}
        selectedValues={member.prepTags}
        isDisabled={isDisabled}
        onToggle={(tag) => onTogglePrepTag(member.memberId, tag)}
      />
      <ToggleChipGroup
        label="Cách nấu thích"
        options={COOK_METHOD_OPTIONS}
        selectedValues={member.likedCookMethods}
        isDisabled={isDisabled}
        onToggle={(method) => onToggleCookMethod(member.memberId, method)}
      />
      <MemberIngredientGroups
        member={member}
        ingredients={ingredients}
        isDisabled={isDisabled}
        onToggleLikedIngredient={onToggleLikedIngredient}
        onToggleDislikedIngredient={onToggleDislikedIngredient}
      />
      {error ? <MemberErrorAlert error={error} onReload={onReload} /> : null}
    </article>
  );
}
