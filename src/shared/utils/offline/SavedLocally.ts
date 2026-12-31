export interface SavedLocally {
  savedLocally: true;
}

export function isSavedLocally(value: unknown): value is SavedLocally {
  return typeof value === "object" && value !== null && "savedLocally" in value;
}
