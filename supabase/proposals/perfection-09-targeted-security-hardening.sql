-- REVIEW CANDIDATE: not a migration. Executed only by disposable fixture.
-- Do not install on any hosted database without separate authorization.
revoke truncate on table public.organizer_event_access,
 public.platform_finance_entries, public.platform_storage_settings from authenticated;

-- Require assurance in the support-specific guard. Leave legacy helper and
-- Finance V2 authorization untouched.
create or replace function private.require_site_customer_support_owner()
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  perform private.require_site_customer_support_enabled();
  if auth.uid() is null
     or not coalesce((select private.is_platform_owner_aal2()), false)
     or not coalesce((select private.is_active_account()), false)
     or (auth.jwt()->>'aal') is distinct from 'aal2' then
    raise exception 'Owner access required' using errcode = '42501';
  end if;
end;
$function$;
