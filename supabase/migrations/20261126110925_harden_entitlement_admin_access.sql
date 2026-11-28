-- Require an active, non-suspended account for platform-owner entitlement tools.
-- Keeps the existing password-only owner login policy; does not add MFA requirements.

create or replace function private.is_bhavishya_platform_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid() is not null
     and coalesce(private.is_active_account(), false)
     and exists (
       select 1
         from public.profiles profile
        where profile.id = auth.uid()
          and profile.platform_role = 'owner'
     );
$function$;

revoke all on function private.is_bhavishya_platform_owner() from public, anon;
grant execute on function private.is_bhavishya_platform_owner() to authenticated, service_role;
