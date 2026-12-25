import { useMemo, useRef, useState, type RefObject } from "react";
import { Link } from "react-router";
import type { HttpRequestFn } from "../../../../../shared/api/httpClient";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { useAddPantryLot } from "../../../application/useAddPantryLot";
import { usePantryLots } from "../../../application/usePantryLots";
import { getVietnamTodayIso } from "../../../domain/pantryDates";
import { PANTRY_DISCLAIMER_TEXT } from "../../../domain/pantryLabels";
import type { QuickAddLotDraft } from "../../../domain/quickAddLotDraft";
import { createPantryLotsApi } from "../../../infrastructure/pantryLotsApi";
import styles from "../../components/pantry.module.css";
import { QuickAddLotSheet } from "../../components/QuickAddLotSheet";
import { UseSoonStrip } from "../../components/UseSoonStrip";
import { AllOpenLotsSection } from "./PantrySections";

export interface PantryPageProps {
  request: HttpRequestFn;
  isReadOnly: boolean;
}

interface StatusAnnouncement {
  id: number;
  text: string;
}

function PantryTopHeader({
  showAddButton,
  status,
  onOpenAdd,
}: {
  showAddButton: boolean;
  status: StatusAnnouncement | null;
  onOpenAdd: () => void;
}) {
  return (
    <>
      <div className={styles.topActions}>
        {showAddButton ? (
          <button
            type="button"
            className={styles.primaryButton}
            onClick={onOpenAdd}
          >
            + Cất đồ vào tủ
          </button>
        ) : null}
        <Link to="/dishes" className={ui.secondaryControl}>
          Sổ món
        </Link>
      </div>
      {status ? (
        <p key={status.id} role="status" className={ui.statusToast}>
          {status.text}
        </p>
      ) : null}
      <p className={`${ui.captionText} ${styles.mutedText}`}>
        {PANTRY_DISCLAIMER_TEXT}
      </p>
    </>
  );
}

function scrollAndFocusHeading(
  headingRef: RefObject<HTMLHeadingElement | null>,
) {
  const prefersReduced =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  headingRef.current?.scrollIntoView?.({
    behavior: prefersReduced ? "auto" : "smooth",
    block: "start",
  });
  headingRef.current?.focus();
}

function PantryColumns({
  pantry,
  todayIso,
  isReadOnly,
  headingRef,
  onOpenAdd,
}: {
  pantry: ReturnType<typeof usePantryLots>;
  todayIso: string;
  isReadOnly: boolean;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onOpenAdd: () => void;
}) {
  const hasAside =
    pantry.useSoonItems.length > 0 || Boolean(pantry.useSoonError);
  return (
    <div
      className={`${styles.layout} ${hasAside ? styles.layoutWithAside : ""}`}
    >
      {hasAside ? (
        <div className={styles.asideColumn}>
          <UseSoonStrip
            items={pantry.useSoonItems}
            overflowCount={pantry.useSoonOverflowCount}
            todayIso={todayIso}
            error={pantry.useSoonError}
            onRetry={pantry.retryUseSoon}
            onViewAll={() => scrollAndFocusHeading(headingRef)}
          />
        </div>
      ) : null}
      <div className={styles.mainColumn}>
        <AllOpenLotsSection
          lots={pantry.lots}
          isLoading={pantry.isLotsLoading}
          error={pantry.lotsError}
          todayIso={todayIso}
          isReadOnly={isReadOnly}
          headingRef={headingRef}
          onRetry={pantry.retryLots}
          onOpenAdd={onOpenAdd}
        />
      </div>
    </div>
  );
}

export function PantryPage({ request, isReadOnly }: PantryPageProps) {
  const api = useMemo(() => createPantryLotsApi(request), [request]);
  const pantry = usePantryLots(api);
  const addLot = useAddPantryLot(api);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [status, setStatus] = useState<StatusAnnouncement | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const allLotsHeadingRef = useRef<HTMLHeadingElement>(null);
  const isEmpty = !pantry.isLotsLoading && pantry.lots?.length === 0;

  const openAddSheet = () => {
    setStatus(null);
    setIsSheetOpen(true);
  };

  const handleSubmitLot = async (draft: QuickAddLotDraft) => {
    const created = await addLot.submitLot(draft, pantry.ingredients);
    if (created) {
      setIsSheetOpen(false);
      setStatus((prev) => ({
        id: (prev?.id ?? 0) + 1,
        text: `Đã cất ${created.label} vào bếp nhà`,
      }));
    }
    return created;
  };

  return (
    <div ref={pageRef} tabIndex={-1} className={styles.page}>
      <PantryTopHeader
        showAddButton={!isReadOnly && !isEmpty}
        status={status}
        onOpenAdd={openAddSheet}
      />
      <PantryColumns
        pantry={pantry}
        todayIso={getVietnamTodayIso()}
        isReadOnly={isReadOnly}
        headingRef={allLotsHeadingRef}
        onOpenAdd={openAddSheet}
      />
      <QuickAddLotSheet
        open={isSheetOpen}
        ingredients={pantry.ingredients}
        isSubmitting={addLot.isSubmitting}
        submitError={addLot.submitError}
        fallbackFocusRef={pageRef}
        onClose={() => setIsSheetOpen(false)}
        onSubmit={handleSubmitLot}
        onResetError={addLot.resetError}
      />
    </div>
  );
}
