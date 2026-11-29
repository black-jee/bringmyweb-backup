export const MAX_SITE_PUBLIC_ASSET_BYTES = 3 * 1024 * 1024;
// Must match the private Storage bucket limit and the SQL byte-reservation RPC ceiling.
export const MAX_SITE_PUBLIC_ASSET_RESERVATION_BYTES = MAX_SITE_PUBLIC_ASSET_BYTES;

export type BudgetReservationStatus = "reserved" | "limited" | "unavailable";

export function budgetReservationStatus(data: unknown, error: unknown): BudgetReservationStatus {
  if (error) return "unavailable";
  if (data === true) return "reserved";
  if (data === false) return "limited";
  return "unavailable";
}
