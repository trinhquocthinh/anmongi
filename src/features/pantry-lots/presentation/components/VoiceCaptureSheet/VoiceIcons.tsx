import styles from "./VoiceCaptureSheet.module.css";
export function MicIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8" />
    </svg>
  );
}

export function WaveBars() {
  return (
    <span className={styles.waveBars} aria-hidden="true">
      <span className={styles.waveBar} />
      <span className={styles.waveBar} />
      <span className={styles.waveBar} />
      <span className={styles.waveBar} />
    </span>
  );
}
