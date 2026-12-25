import { plannedDishConflictSchema } from "@trinhquocthinh/contracts";

export type ParsedPlannedDishConflict = ReturnType<
  typeof plannedDishConflictSchema.parse
>;

export function isRetryableTransportError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === "NetworkError") return true;
  if (
    "status" in error &&
    typeof (error as { status?: unknown }).status === "number" &&
    (error as { status: number }).status >= 500
  ) {
    return true;
  }
  return false;
}

export function parsePlannedDishConflict(
  error: unknown,
): ParsedPlannedDishConflict | null {
  if (!(error instanceof Error) || !("details" in error)) {
    return null;
  }
  const details = (error as { details?: unknown }).details;
  if (
    typeof details !== "object" ||
    details === null ||
    !("currentPlannedDish" in details)
  ) {
    return null;
  }
  const parsed = plannedDishConflictSchema.safeParse(
    (details as { currentPlannedDish: unknown }).currentPlannedDish,
  );
  return parsed.success ? parsed.data : null;
}
