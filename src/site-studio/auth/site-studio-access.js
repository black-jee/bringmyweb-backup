// Customer Site Studio access is independent of Bhavishya Dashboard ownership.
// Every authenticated Supabase user may enter the customer workspace; database
// row-level security and auth.uid()-scoped queries isolate each customer's data.
// The private Bhavishya Dashboard must enforce its own owner authorization and
// must never reuse this customer-workspace access decision.
export function canPlatformOwnerEnterSiteStudio(user) {
  return typeof user?.id === "string" && user.id.length > 0;
}
