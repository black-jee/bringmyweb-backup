-- These routines are trigger-only. Keep them out of direct client execution;
-- PostgreSQL invokes an attached trigger function through its stored trigger OID.
begin;

revoke all on function private.enforce_free_organizer_pilot_limit()
  from public, anon, authenticated;
revoke all on function private.guard_organizer_plan_fields()
  from public, anon, authenticated;
revoke all on function private.enforce_payment_evidence_storage_quota()
  from public, anon, authenticated;

commit;
