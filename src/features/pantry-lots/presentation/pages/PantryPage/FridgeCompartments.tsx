import type { PantryLotDto } from "@trinhquocthinh/contracts";
import { PANTRY_DISCLAIMER_TEXT } from "../../../domain/pantryLabels";
import styles from "../../components/pantry.module.css";
import { PantryLotCard } from "../../components/PantryLotCard";

export function FreezerCompartment({
  lots,
  todayIso,
  onSelectLot,
}: {
  lots: readonly PantryLotDto[];
  todayIso: string;
  onSelectLot: (lot: PantryLotDto) => void;
}) {
  return (
    <div className={styles.fridgeCavityFreezer}>
      <div className={styles.fridgeLedCool} aria-hidden="true" />
      <div className={styles.compartmentHeader}>
        <span className={styles.compartmentTitleFreezer}>Ngăn đông</span>
        <span className={styles.compartmentTempFreezer}>
          {`${lots.length} nguyên liệu · -18°C`}
        </span>
      </div>
      {lots.length > 0 ? (
        <div className={styles.shelfGrid}>
          {lots.map((lot) => (
            <PantryLotCard
              key={lot.id}
              lot={lot}
              todayIso={todayIso}
              onSelect={onSelectLot}
            />
          ))}
        </div>
      ) : (
        <p className={styles.shelfEmptyText}>Ngăn đông đang trống</p>
      )}
      <div className={styles.freezerShelf} aria-hidden="true" />
    </div>
  );
}

function CrisperDrawer({
  crisperLots,
  todayIso,
  onSelectLot,
}: {
  crisperLots: readonly PantryLotDto[];
  todayIso: string;
  onSelectLot: (lot: PantryLotDto) => void;
}) {
  return (
    <div className={styles.crisperDrawer}>
      <div className={styles.compartmentHeader}>
        <span className={styles.compartmentTitleCrisper}>
          Hộc rau củ &amp; đậu tươi
        </span>
        <span className={styles.crisperHandle} aria-hidden="true" />
      </div>
      {crisperLots.length > 0 ? (
        <div className={styles.shelfGrid}>
          {crisperLots.map((lot) => (
            <PantryLotCard
              key={lot.id}
              lot={lot}
              todayIso={todayIso}
              onSelect={onSelectLot}
            />
          ))}
        </div>
      ) : (
        <p className={styles.shelfEmptyText}>Chưa có rau củ hay đậu tươi</p>
      )}
    </div>
  );
}

export function ChillerCompartment({
  mainLots,
  crisperLots,
  todayIso,
  isReadOnly,
  onOpenAdd,
  onSelectLot,
}: {
  mainLots: readonly PantryLotDto[];
  crisperLots: readonly PantryLotDto[];
  todayIso: string;
  isReadOnly: boolean;
  onOpenAdd: () => void;
  onSelectLot: (lot: PantryLotDto) => void;
}) {
  return (
    <div className={styles.fridgeCavityChiller}>
      <div className={styles.fridgeLed} aria-hidden="true" />
      <div className={styles.compartmentHeader}>
        <span className={styles.compartmentTitleChiller}>Kệ ngăn mát</span>
        <span className={styles.compartmentTempChiller}>4°C</span>
      </div>
      <div className={`${styles.shelfGrid} ${styles.chillerMainGrid}`}>
        {mainLots.map((lot) => (
          <PantryLotCard
            key={lot.id}
            lot={lot}
            todayIso={todayIso}
            onSelect={onSelectLot}
          />
        ))}
        {!isReadOnly ? (
          <button
            type="button"
            className={styles.shelfAddTile}
            onClick={onOpenAdd}
          >
            <span className={styles.shelfAddPlus} aria-hidden="true">
              +
            </span>
            <span>Cất thêm</span>
          </button>
        ) : null}
      </div>
      <div className={styles.glassShelf} aria-hidden="true" />
      <CrisperDrawer
        crisperLots={crisperLots}
        todayIso={todayIso}
        onSelectLot={onSelectLot}
      />
    </div>
  );
}

export function WoodenPantryCabinet({
  lots,
  todayIso,
  onSelectLot,
}: {
  lots: readonly PantryLotDto[];
  todayIso: string;
  onSelectLot: (lot: PantryLotDto) => void;
}) {
  return (
    <aside className={styles.woodCabinet} aria-label="Kệ bếp bên ngoài">
      <div className={styles.woodCabinetTop}>
        <div className={styles.compartmentHeader}>
          <span className={styles.compartmentTitleAmbient}>
            Kệ bếp bên ngoài
          </span>
          <span
            className={styles.ambientCountPill}
          >{`${lots.length} nguyên liệu`}</span>
        </div>
        {lots.length > 0 ? (
          <div className={styles.ambientGrid}>
            {lots.map((lot) => (
              <PantryLotCard
                key={lot.id}
                lot={lot}
                todayIso={todayIso}
                onSelect={onSelectLot}
              />
            ))}
          </div>
        ) : (
          <p className={styles.shelfEmptyText}>Chưa có đồ để bên ngoài</p>
        )}
        <div className={styles.woodPlank} aria-hidden="true" />
      </div>
      <p className={styles.cabinetNote}>{PANTRY_DISCLAIMER_TEXT}</p>
    </aside>
  );
}
