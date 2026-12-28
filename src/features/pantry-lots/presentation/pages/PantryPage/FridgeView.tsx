import type { PantryLotDto, StorageZone } from "@trinhquocthinh/contracts";
import { PANTRY_DISCLAIMER_TEXT } from "../../../domain/pantryLabels";
import styles from "../../components/pantry.module.css";
import {
  ChillerCompartment,
  FreezerCompartment,
  WoodenPantryCabinet,
} from "./FridgeCompartments";

export type ZoneFilter = "ALL" | StorageZone;

const CRISPER_CATEGORIES: ReadonlySet<string> = new Set([
  "LEAFY_VEG_TOFU",
  "HARDY_VEG_FRUIT",
  "FRESH_HERB_CONDIMENT",
]);

function isCrisperLot(lot: PantryLotDto): boolean {
  return (
    lot.storageZone === "CHILLER" && CRISPER_CATEGORIES.has(lot.categoryCode)
  );
}

interface FridgeApplianceProps {
  freezerLots: readonly PantryLotDto[];
  chillerMainLots: readonly PantryLotDto[];
  crisperLots: readonly PantryLotDto[];
  showFreezer: boolean;
  showChiller: boolean;
  todayIso: string;
  isReadOnly: boolean;
  onOpenAdd: () => void;
  onSelectLot: (lot: PantryLotDto) => void;
}

function FridgeAppliance(props: FridgeApplianceProps) {
  const {
    freezerLots,
    chillerMainLots,
    crisperLots,
    showFreezer,
    showChiller,
    todayIso,
    isReadOnly,
    onOpenAdd,
    onSelectLot,
  } = props;
  const fridgeCount =
    freezerLots.length + chillerMainLots.length + crisperLots.length;
  return (
    <div className={styles.fridgeShell}>
      <div className={styles.fridgeTopBar}>
        <span className={styles.fridgeBrand}>
          <span className={styles.fridgePowerDot} aria-hidden="true" />
          <span>Tủ lạnh nhà mình</span>
        </span>
        <span className={styles.fridgeCountText}>
          {`${fridgeCount} món trong tủ`}
        </span>
      </div>
      {showFreezer ? (
        <FreezerCompartment
          lots={freezerLots}
          todayIso={todayIso}
          onSelectLot={onSelectLot}
        />
      ) : null}
      {showFreezer && showChiller ? (
        <div className={styles.fridgeDivider} aria-hidden="true">
          <span className={styles.fridgeSeam} />
          <span className={styles.fridgeHandle} />
          <span className={styles.fridgeSeam} />
        </div>
      ) : null}
      {showChiller ? (
        <ChillerCompartment
          mainLots={chillerMainLots}
          crisperLots={crisperLots}
          todayIso={todayIso}
          isReadOnly={isReadOnly}
          onOpenAdd={onOpenAdd}
          onSelectLot={onSelectLot}
        />
      ) : null}
    </div>
  );
}

export function FridgeView({
  lots,
  activeZone,
  todayIso,
  isReadOnly,
  onOpenAdd,
  onSelectLot,
}: {
  lots: readonly PantryLotDto[];
  activeZone: ZoneFilter;
  todayIso: string;
  isReadOnly: boolean;
  onOpenAdd: () => void;
  onSelectLot: (lot: PantryLotDto) => void;
}) {
  const freezerLots = lots.filter((lot) => lot.storageZone === "FREEZER");
  const chillerMainLots = lots.filter(
    (lot) => lot.storageZone === "CHILLER" && !isCrisperLot(lot),
  );
  const crisperLots = lots.filter(isCrisperLot);
  const ambientLots = lots.filter(
    (lot) => lot.storageZone === "PANTRY_AMBIENT",
  );
  const showFreezer = activeZone === "ALL" || activeZone === "FREEZER";
  const showChiller = activeZone === "ALL" || activeZone === "CHILLER";
  const showAmbient = activeZone === "ALL" || activeZone === "PANTRY_AMBIENT";
  const showFridge = showFreezer || showChiller;

  return (
    <div
      className={
        showFridge && showAmbient
          ? styles.kitchenScene
          : styles.kitchenSceneSingle
      }
    >
      {showFridge ? (
        <FridgeAppliance
          freezerLots={freezerLots}
          chillerMainLots={chillerMainLots}
          crisperLots={crisperLots}
          showFreezer={showFreezer}
          showChiller={showChiller}
          todayIso={todayIso}
          isReadOnly={isReadOnly}
          onOpenAdd={onOpenAdd}
          onSelectLot={onSelectLot}
        />
      ) : null}
      {showAmbient ? (
        <WoodenPantryCabinet
          lots={ambientLots}
          todayIso={todayIso}
          onSelectLot={onSelectLot}
        />
      ) : (
        <p className={styles.disclaimerRow}>{PANTRY_DISCLAIMER_TEXT}</p>
      )}
    </div>
  );
}
