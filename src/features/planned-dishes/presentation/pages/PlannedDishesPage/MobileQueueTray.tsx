import type { PlannedDishDto } from "@trinhquocthinh/contracts";
import { useEffect, useRef, useState, type RefObject } from "react";
import styles from "../../components/plannedDishes.module.css";

function buildTrayPreview(items: readonly PlannedDishDto[] | null): string {
  if (!items || items.length === 0) return "Chưa chọn món nào";
  const firstName = items[0]!.dishSnapshot.name;
  return items.length === 1
    ? `#1 ${firstName}`
    : `#1 ${firstName} + ${items.length - 1} món`;
}

export function MobileQueueTray({
  buttonRef,
  items,
  maxDishes,
  isOpen,
  onOpen,
}: {
  buttonRef: RefObject<HTMLButtonElement | null>;
  items: readonly PlannedDishDto[] | null;
  maxDishes: number;
  isOpen: boolean;
  onOpen: () => void;
}) {
  const count = items?.length ?? 0;
  const prevCountRef = useRef<number | null>(null);
  const [pulseKey, setPulseKey] = useState(0);

  useEffect(() => {
    if (prevCountRef.current !== null && count > prevCountRef.current) {
      setPulseKey((k) => k + 1);
    }
    if (items !== null) prevCountRef.current = count;
  }, [count, items]);

  return (
    <div
      className={`${styles.mobileTrayWrap} ${isOpen ? styles.mobileTrayHidden : ""}`}
    >
      <button
        ref={buttonRef}
        key={pulseKey}
        type="button"
        className={`${styles.mobileTrayButton} ${pulseKey > 0 ? styles.trayPulse : ""}`}
        aria-expanded={isOpen}
        onClick={onOpen}
      >
        <span className={styles.mobileTrayLeft}>
          <span
            className={`${styles.mobileTrayBadge} ${pulseKey > 0 ? styles.badgePop : ""}`}
          >
            {`${count} / ${maxDishes}`}
          </span>{" "}
          <span className={styles.mobileTrayText}>
            <span className={styles.mobileTrayKicker}>
              Món sắp nấu · Bấm để quản lý
            </span>{" "}
            <span className={styles.mobileTrayPreview}>
              {buildTrayPreview(items)}
            </span>
          </span>
        </span>{" "}
        <span className={styles.mobileTrayAction}>Mở ▲</span>
      </button>
    </div>
  );
}
