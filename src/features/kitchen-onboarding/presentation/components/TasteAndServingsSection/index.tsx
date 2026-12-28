import type { Region } from "@trinhquocthinh/contracts";
import { REGION_OPTIONS } from "../../../domain/onboardingLabels";
import styles from "../onboarding.module.css";

interface TasteAndServingsSectionProps {
  region: Region;
  defaultServings: number;
  isDisabled: boolean;
  servingsError: string | null;
  onSelectRegion: (region: Region) => void;
  onChangeServings: (delta: -1 | 1) => void;
}

function RegionFieldset({
  region,
  isDisabled,
  onSelectRegion,
}: {
  region: Region;
  isDisabled: boolean;
  onSelectRegion: (region: Region) => void;
}) {
  return (
    <fieldset className={`${styles.fieldset} ${styles.group}`}>
      <legend className={styles.groupLabel}>Khẩu vị vùng miền</legend>
      <div className={styles.regionGrid}>
        {REGION_OPTIONS.map((opt) => {
          const selected = region === opt.value;
          return (
            <label
              key={opt.value}
              className={
                selected ? `${styles.chip} ${styles.chipSelected}` : styles.chip
              }
            >
              <input
                type="radio"
                name="kitchen-region"
                value={opt.value}
                checked={selected}
                disabled={isDisabled}
                className={styles.srOnlyRadio}
                onChange={() => onSelectRegion(opt.value)}
              />
              {selected ? <span aria-hidden="true">✓</span> : null}
              <span>{opt.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function ServingsStepper({
  defaultServings,
  isDisabled,
  servingsError,
  onChangeServings,
}: {
  defaultServings: number;
  isDisabled: boolean;
  servingsError: string | null;
  onChangeServings: (delta: -1 | 1) => void;
}) {
  return (
    <div className={styles.servingsGroup}>
      <div className={styles.servingsRow}>
        <span className={styles.groupLabel}>Số phần nấu mặc định</span>
        <div className={styles.stepper}>
          <button
            type="button"
            aria-label="Giảm số phần"
            className={styles.stepperButton}
            disabled={isDisabled || defaultServings <= 1}
            onClick={() => onChangeServings(-1)}
          >
            −
          </button>
          <span className={styles.servingsValue} aria-live="polite">
            {defaultServings} phần
          </span>
          <button
            type="button"
            aria-label="Tăng số phần"
            className={styles.stepperButton}
            disabled={isDisabled}
            onClick={() => onChangeServings(1)}
          >
            +
          </button>
        </div>
      </div>
      {servingsError ? (
        <p role="alert" className={styles.alertMessage}>
          {servingsError}
        </p>
      ) : null}
    </div>
  );
}

export function TasteAndServingsSection({
  region,
  defaultServings,
  isDisabled,
  servingsError,
  onSelectRegion,
  onChangeServings,
}: TasteAndServingsSectionProps) {
  return (
    <section className={styles.section}>
      <div className={styles.card}>
        <h2 className={styles.sectionTitle}>Khẩu vị &amp; số phần</h2>
        <RegionFieldset
          region={region}
          isDisabled={isDisabled}
          onSelectRegion={onSelectRegion}
        />
        <ServingsStepper
          defaultServings={defaultServings}
          isDisabled={isDisabled}
          servingsError={servingsError}
          onChangeServings={onChangeServings}
        />
      </div>
    </section>
  );
}
