export const MAX_SITE_PUBLIC_ASSET_BYTES = 3 * 1024 * 1024;
// Reserve the legacy bucket's full 5 MiB ceiling conservatively; served objects remain capped at 3 MiB.
// The SQL budget RPC must accept this reservation even though the private bucket is limited to 3 MiB.
export const MAX_SITE_PUBLIC_ASSET_RESERVATION_BYTES = 5 * 1024 * 1024;

export type BudgetReservationStatus = "reserved" | "limited" | "unavailable";

export function budgetReservationStatus(data: unknown, error: unknown): BudgetReservationStatus {
  if (error) return "unavailable";
  if (data === true) return "reserved";
  if (data === false) return "limited";
  return "unavailable";
}
