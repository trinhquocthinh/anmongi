import { cleanSingleLineText } from "./cleanSingleLineText";

/** Draft waiting for the user to save or dismiss it. RAM only: F5 drops it. */
let pendingPrefill: string | null = null;

export function setPendingPrefill(text: string): void {
  pendingPrefill = cleanSingleLineText(text, 200) || null;
}
export function peekPendingPrefill(): string | null {
  return pendingPrefill;
}
export function clearPendingPrefill(): void {
  pendingPrefill = null;
}
