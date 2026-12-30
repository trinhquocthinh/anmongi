import type {
  CreatePantryLotBatchResponse,
  PantryLotDto,
} from "@trinhquocthinh/contracts";
import { useMemo, useRef, useState, type RefObject } from "react";
import { Link } from "react-router";
import type { HttpRequestFn } from "../../../../../shared/api/httpClient";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { usePantryLots } from "../../../application/usePantryLots";
import { getVietnamTodayIso } from "../../../domain/pantryDates";
import { createPantryLotsApi } from "../../../infrastructure/pantryLotsApi";
import { LotDetailSheet } from "../../components/LotDetailSheet";
import styles from "../../components/pantry.module.css";
import { StorePantrySheet } from "../../components/StorePantrySheet";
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
      ? `${lotCount} nguyên liệu đang mở · Không cần nhập gram hay giá tiền`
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

export function PantryPage({ request, isReadOnly }: PantryPageProps) {
  const api = useMemo(() => createPantryLotsApi(request), [request]);
  const pantry = usePantryLots(api);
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

  const handleStored = (result: CreatePantryLotBatchResponse) => {
    setIsSheetOpen(false);
    const reminder = result.openDefrostReminder;
    const extra = reminder
      ? ` · Nhắc rã đông ${reminder.frozenIngredientLabels.join(", ")} cho món ${reminder.plannedDishName}`
      : "";
    setStatus((prev) => ({
      id: (prev?.id ?? 0) + 1,
      text: `Đã cất ${result.createdLots.length} món vào tủ lạnh${extra}`,
    }));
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
      <StorePantrySheet
        open={isSheetOpen}
        api={api}
        fallbackFocusRef={pageRef}
        onClose={() => setIsSheetOpen(false)}
        onStored={handleStored}
      />
      <LotDetailSheet
        lot={selectedLot}
        todayIso={todayIso}
        onClose={() => setSelectedLot(null)}
      />
    </div>
  );
}
