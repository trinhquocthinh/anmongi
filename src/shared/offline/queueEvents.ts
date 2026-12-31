export const OFFLINE_QUEUE_EVENT = "anmongi:offline-queue";

export function notifyQueue(): void {
  window.dispatchEvent(new Event(OFFLINE_QUEUE_EVENT));
}
