// The primary platform owner also uses Site Studio as an ordinary, owner-scoped
// website workspace. Keep this exception limited to the one provisioned identity.
// The synthetic address is the internal Supabase Auth alias used by the Bhavishya
// username/password login; it is not a deliverable email address.
const PRIMARY_OWNER_EMAILS = new Set([
  "bhavishyanamdeo23@gmail.com",
  "bhavishya@auth.bhavishyacodz.invalid",
]);

export function isPrimaryBhavishyaOwnerIdentity(user) {
  const email = typeof user?.email === "string" ? user.email.trim().toLowerCase() : "";
  return PRIMARY_OWNER_EMAILS.has(email);
}

export function canPlatformOwnerEnterSiteStudio(user, profile) {
  // A platform-owner role is not a blanket Site Studio admin grant. Only the
  // explicitly provisioned primary owner may open their own auth.uid()-scoped
  // workspace; all other platform-owner identities remain denied.
  return profile?.platform_role !== "owner" || isPrimaryBhavishyaOwnerIdentity(user);
}
