import type { PantryLotDto } from "@trinhquocthinh/contracts";
import { useMemo, useRef, useState, type RefObject } from "react";
import { Link } from "react-router";
import type { HttpRequestFn } from "../../../../../shared/api/httpClient";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { useAddPantryLot } from "../../../application/useAddPantryLot";
import { usePantryLots } from "../../../application/usePantryLots";
import { getVietnamTodayIso } from "../../../domain/pantryDates";
import type { QuickAddLotDraft } from "../../../domain/quickAddLotDraft";
import { createPantryLotsApi } from "../../../infrastructure/pantryLotsApi";
import { LotDetailSheet } from "../../components/LotDetailSheet";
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
  lotCount,
  showAddButton,
  status,
  onOpenAdd,
}: {
  lotCount: number | null;
  showAddButton: boolean;
  status: StatusAnnouncement | null;
  onOpenAdd: () => void;
}) {
  const subtitle =
    lotCount !== null && lotCount > 0
      ? `${lotCount} lô đang mở · Không cần nhập gram hay giá tiền`
      : "Nhớ đồ giúp nhà mình · Không cần nhập gram hay giá tiền";

  return (
    <>
      <div className={styles.introBar}>
        <p className={styles.introSubtitle}>{subtitle}</p>
        <div className={styles.introActions}>
          <Link to="/dishes" className={styles.catalogLink}>
            <img
              src="/nav-icons/cookbook.webp"
              alt=""
              aria-hidden="true"
              width={24}
              height={24}
              decoding="async"
              className={styles.catalogIconImg}
            />
            <span>Sổ món</span>
          </Link>
          {showAddButton ? (
            <button
              type="button"
              className={`${styles.primaryButton} ${styles.addButton}`}
              onClick={onOpenAdd}
            >
              + Cất đồ vào tủ
            </button>
          ) : null}
        </div>
      </div>
      {status ? (
        <p key={status.id} role="status" className={ui.statusToast}>
          {status.text}
        </p>
      ) : null}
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

function PantryBody({
  pantry,
  hasUseSoon,
  todayIso,
  isReadOnly,
  headingRef,
  onOpenAdd,
  onSelectLot,
}: {
  pantry: ReturnType<typeof usePantryLots>;
  hasUseSoon: boolean;
  todayIso: string;
  isReadOnly: boolean;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onOpenAdd: () => void;
  onSelectLot: (lot: PantryLotDto) => void;
}) {
  return (
    <>
      {hasUseSoon ? (
        <UseSoonStrip
          items={pantry.useSoonItems}
          overflowCount={pantry.useSoonOverflowCount}
          todayIso={todayIso}
          error={pantry.useSoonError}
          onRetry={pantry.retryUseSoon}
          onSelectLot={onSelectLot}
          onViewAll={() => scrollAndFocusHeading(headingRef)}
        />
      ) : null}
      <AllOpenLotsSection
        lots={pantry.lots}
        isLoading={pantry.isLotsLoading}
        error={pantry.lotsError}
        todayIso={todayIso}
        isReadOnly={isReadOnly}
        headingRef={headingRef}
        onRetry={pantry.retryLots}
        onOpenAdd={onOpenAdd}
        onSelectLot={onSelectLot}
      />
    </>
  );
}

function PantrySheets({
  isSheetOpen,
  selectedLot,
  pantry,
  addLot,
  todayIso,
  pageRef,
  onCloseAdd,
  onSubmitLot,
  onCloseDetail,
}: {
  isSheetOpen: boolean;
  selectedLot: PantryLotDto | null;
  pantry: ReturnType<typeof usePantryLots>;
  addLot: ReturnType<typeof useAddPantryLot>;
  todayIso: string;
  pageRef: RefObject<HTMLDivElement | null>;
  onCloseAdd: () => void;
  onSubmitLot: (draft: QuickAddLotDraft) => Promise<PantryLotDto | null>;
  onCloseDetail: () => void;
}) {
  return (
    <>
      <QuickAddLotSheet
        open={isSheetOpen}
        ingredients={pantry.ingredients}
        isSubmitting={addLot.isSubmitting}
        submitError={addLot.submitError}
        fallbackFocusRef={pageRef}
        onClose={onCloseAdd}
        onSubmit={onSubmitLot}
        onResetError={addLot.resetError}
      />
      <LotDetailSheet
        lot={selectedLot}
        todayIso={todayIso}
        onClose={onCloseDetail}
      />
    </>
  );
}

export function PantryPage({ request, isReadOnly }: PantryPageProps) {
  const api = useMemo(() => createPantryLotsApi(request), [request]);
  const pantry = usePantryLots(api);
  const addLot = useAddPantryLot(api);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [selectedLot, setSelectedLot] = useState<PantryLotDto | null>(null);
  const [status, setStatus] = useState<StatusAnnouncement | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const allLotsHeadingRef = useRef<HTMLHeadingElement>(null);
  const isEmpty = !pantry.isLotsLoading && pantry.lots?.length === 0;
  const hasUseSoon =
    pantry.useSoonItems.length > 0 || Boolean(pantry.useSoonError);
  const todayIso = getVietnamTodayIso();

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
        lotCount={pantry.lots ? pantry.lots.length : null}
        showAddButton={!isReadOnly && !isEmpty}
        status={status}
        onOpenAdd={openAddSheet}
      />
      <PantryBody
        pantry={pantry}
        hasUseSoon={hasUseSoon}
        todayIso={todayIso}
        isReadOnly={isReadOnly}
        headingRef={allLotsHeadingRef}
        onOpenAdd={openAddSheet}
        onSelectLot={setSelectedLot}
      />
      <PantrySheets
        isSheetOpen={isSheetOpen}
        selectedLot={selectedLot}
        pantry={pantry}
        addLot={addLot}
        todayIso={todayIso}
        pageRef={pageRef}
        onCloseAdd={() => setIsSheetOpen(false)}
        onSubmitLot={handleSubmitLot}
        onCloseDetail={() => setSelectedLot(null)}
      />
    </div>
  );
}
