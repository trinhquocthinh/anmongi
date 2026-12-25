import { useState } from "react";
import styles from "./onboarding.module.css";

interface ChipOption {
  id: string;
  label: string;
  disabled?: boolean;
}

export function CollapsibleChipGroup({
  title,
  selectedIds,
  options,
  defaultOpen = false,
  isDisabled,
  onToggle,
}: {
  title: string;
  selectedIds: readonly string[];
  options: readonly ChipOption[];
  defaultOpen?: boolean;
  isDisabled: boolean;
  onToggle: (id: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const selectedCount = options.filter((opt) =>
    selectedIds.includes(opt.id),
  ).length;

  return (
    <div className={styles.group}>
      <button
        type="button"
        className={styles.collapseToggle}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <span>
          {title} ({selectedCount})
        </span>
        <span aria-hidden="true">{isOpen ? "▾" : "▸"}</span>
      </button>
      {isOpen ? (
        <div className={styles.chipList}>
          {options.map((opt) => {
            const selected = selectedIds.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={selected}
                disabled={isDisabled || Boolean(opt.disabled)}
                className={
                  selected
                    ? `${styles.chip} ${styles.chipSelected}`
                    : styles.chip
                }
                onClick={() => onToggle(opt.id)}
              >
                {selected ? <span aria-hidden="true">✓</span> : null}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
