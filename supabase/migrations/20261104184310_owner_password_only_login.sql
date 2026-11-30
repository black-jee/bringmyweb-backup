-- Switch King Login to Gmail/password while preserving the platform-owner role boundary.
-- The helper name is retained because existing policies and trigger functions depend on it.
-- It now checks only the trusted profiles.platform_role value, not the JWT assurance level.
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
  'Legacy function name retained for policy compatibility. Authorizes only the trusted platform-owner role; does not require AAL2/MFA.';

commit;
