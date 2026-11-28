-- Restore the explicitly chosen password-only BHAVISHYA owner access model.
-- Keep the legacy helper name because existing policies and owner RPCs depend on it.
-- Authorization still requires the trusted platform-owner profile role; downstream
-- admin RPCs continue to enforce active-account checks and authenticated execution.
begin;

create or replace function private.is_platform_owner_aal2()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select (select private.is_platform_owner());
$function$;

revoke all on function private.is_platform_owner_aal2() from public, anon;
grant execute on function private.is_platform_owner_aal2() to authenticated, service_role;

comment on function private.is_platform_owner_aal2() is
  'Legacy function name retained for policy compatibility. BHAVISHYA owner access uses password-only sign-in and the trusted platform-owner role; AAL2/MFA is not required.';

commit;
