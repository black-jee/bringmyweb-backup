export type BudgetReservationStatus = "reserved" | "limited" | "unavailable";

export function budgetReservationStatus(data: unknown, error: unknown): BudgetReservationStatus {
  if (error) return "unavailable";
  if (data === true) return "reserved";
  if (data === false) return "limited";
  return "unavailable";
}
