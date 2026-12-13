export function isAlert(threshold: number, available: number): boolean {
  if (!Number.isFinite(threshold) || threshold <= 0) return false;
  if (!Number.isFinite(available)) return false;
  return available <= threshold + 0.0005;
}

export function shortage(threshold: number, available: number): number {
  return Math.max(0, threshold - available);
}
