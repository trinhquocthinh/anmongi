export function computeEffectiveGateLevel(
  feBuiltLevel: number,
  statusLevel: number | null | undefined,
): number {
  return Math.min(feBuiltLevel, statusLevel ?? 0);
}
