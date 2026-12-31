/** Remove the sensitive parameter while preserving unrelated URL data. */
function withoutPrefill(value: string): string {
  const queryStart = value.indexOf("?");
  if (queryStart === -1) return value;
  const hashStart = value.indexOf("#", queryStart);
  const hash = hashStart === -1 ? "" : value.slice(hashStart);
  const params = new URLSearchParams(
    value.slice(queryStart + 1, hashStart === -1 ? undefined : hashStart),
  );
  if (!params.has("prefillText")) return value;
  params.delete("prefillText");
  const search = params.toString();
  return `${value.slice(0, queryStart)}${search ? `?${search}` : ""}${hash}`;
}

function cleanHistoryState(state: unknown): unknown {
  if (typeof state === "string") return withoutPrefill(state);
  if (Array.isArray(state)) return state.map(cleanHistoryState);
  if (state && typeof state === "object") {
    return Object.fromEntries(
      Object.entries(state)
        .filter(([key]) => key !== "prefillText")
        .map(([key, value]) => [key, cleanHistoryState(value)]),
    );
  }
  return state;
}

export function clearPrefillFromHistory(): void {
  const { pathname, search, hash } = window.location;
  window.history.replaceState(
    cleanHistoryState(window.history.state),
    "",
    withoutPrefill(`${pathname}${search}${hash}`),
  );
}
