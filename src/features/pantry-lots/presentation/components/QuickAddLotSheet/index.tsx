import type {
  IngredientDto,
  PantryLotDto,
  ShelfLifeCategoryCode,
} from "@trinhquocthinh/contracts";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from "react";
import { BottomSheet } from "../../../../../shared/components/BottomSheet";
import type { AddPantryLotError } from "../../../application/useAddPantryLot";
import { computePreviewReviewDate } from "../../../domain/pantryDates";
import {
  createInitialQuickAddDraft,
  getCategoryDefaults,
  validateQuickAddDraft,
  type QuickAddLotDraft,
  type QuickAddValidationError,
} from "../../../domain/quickAddLotDraft";
import styles from "./QuickAddLotSheet.module.css";
import {
  CategoryRadioGrid,
  LotSizeField,
  StorageZoneField,
} from "./QuickAddFields";
import { LabelInputField, QuickAddFormFooter } from "./QuickAddTextFields";

interface QuickAddLotSheetProps {
  open: boolean;
  ingredients: readonly IngredientDto[];
  isSubmitting: boolean;
  submitError: AddPantryLotError | null;
  fallbackFocusRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
  onSubmit: (draft: QuickAddLotDraft) => Promise<PantryLotDto | null>;
  onResetError: () => void;
}

function resolveFieldErrors(
  clientError: QuickAddValidationError | null,
  submitError: AddPantryLotError | null,
) {
  return {
    label: clientError?.field === "label" ? clientError.message : null,
    category:
      clientError?.field === "categoryCode"
        ? clientError.message
        : submitError?.target === "categoryCode"
          ? submitError.message
          : null,
    zone: submitError?.target === "storageZone" ? submitError.message : null,
    general: submitError?.target === "submit" ? submitError.message : null,
  };
}

function useQuickAddForm(
  open: boolean,
  onClose: () => void,
  onSubmit: (draft: QuickAddLotDraft) => Promise<PantryLotDto | null>,
  onResetError: () => void,
) {
  const [draft, setDraft] = useState(createInitialQuickAddDraft);
  const [clientError, setClientError] =
    useState<QuickAddValidationError | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const firstCatRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) nameRef.current?.focus();
  }, [open]);

  const clearErrors = () => {
    setClientError(null);
    onResetError();
  };

  const updateDraft = (changes: Partial<QuickAddLotDraft>) => {
    clearErrors();
    setDraft((prev) => ({ ...prev, ...changes }));
  };

  const handleClose = () => {
    setDraft(createInitialQuickAddDraft());
    clearErrors();
    onClose();
  };

  const handleSelectCategory = (code: ShelfLifeCategoryCode) =>
    updateDraft({ categoryCode: code, ...getCategoryDefaults(code) });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateQuickAddDraft(draft);
    clearErrors();
    if (validation) {
      setClientError(validation);
      (validation.field === "label" ? nameRef : firstCatRef).current?.focus();
      return;
    }
    if (await onSubmit(draft)) setDraft(createInitialQuickAddDraft());
  };

  return {
    draft,
    clientError,
    nameRef,
    firstCatRef,
    handleClose,
    handleSelectCategory,
    handleSubmit,
    handleLabelChange: (label: string) => updateDraft({ label }),
    handleZoneChange: (storageZone: QuickAddLotDraft["storageZone"]) =>
      updateDraft({ storageZone }),
    handleSizeChange: (lotSize: QuickAddLotDraft["lotSize"]) =>
      updateDraft({ lotSize }),
    handleExpiryChange: (packageExpiryDate: string) =>
      updateDraft({ packageExpiryDate }),
  };
}

export function QuickAddLotSheet(props: QuickAddLotSheetProps) {
  const { open, ingredients, isSubmitting, submitError, fallbackFocusRef } =
    props;
  const form = useQuickAddForm(
    open,
    props.onClose,
    props.onSubmit,
    props.onResetError,
  );
  const catErrId = useId();
  const zoneErrId = useId();
  const errors = resolveFieldErrors(form.clientError, submitError);

  return (
    <BottomSheet
      open={open}
      title="Cất đồ vào tủ"
      preventClose={isSubmitting}
      fallbackFocusRef={fallbackFocusRef}
      onClose={form.handleClose}
    >
      <form className={styles.form} onSubmit={(e) => void form.handleSubmit(e)}>
        <LabelInputField
          value={form.draft.label}
          ingredients={ingredients}
          disabled={isSubmitting}
          error={errors.label}
          inputRef={form.nameRef}
          onChange={form.handleLabelChange}
        />
        <CategoryRadioGrid
          selected={form.draft.categoryCode}
          disabled={isSubmitting}
          error={errors.category}
          errorId={catErrId}
          firstRadioRef={form.firstCatRef}
          onSelect={form.handleSelectCategory}
        />
        <StorageZoneField
          storageZone={form.draft.storageZone}
          disabled={isSubmitting}
          error={errors.zone}
          errorId={zoneErrId}
          onSelect={form.handleZoneChange}
        />
        <LotSizeField
          lotSize={form.draft.lotSize}
          disabled={isSubmitting}
          onSelect={form.handleSizeChange}
        />
        <QuickAddFormFooter
          expiryDate={form.draft.packageExpiryDate}
          previewDate={computePreviewReviewDate(form.draft)}
          generalError={errors.general}
          isSubmitting={isSubmitting}
          onChangeExpiry={form.handleExpiryChange}
        />
      </form>
    </BottomSheet>
  );
}
