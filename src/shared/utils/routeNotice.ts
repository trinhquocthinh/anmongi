type RouteNoticeTone = "success" | "error";

export interface RouteNotice {
  readonly tone: RouteNoticeTone;
  readonly text: string;
}

export function readRouteNotice(state: unknown): RouteNotice | null {
  if (typeof state !== "object" || state === null) {
    return null;
  }
  const record = state as Record<string, unknown>;
  if (record.tone !== "success" && record.tone !== "error") {
    return null;
  }
  if (typeof record.text !== "string" || record.text.trim().length === 0) {
    return null;
  }
  return { tone: record.tone, text: record.text };
}
