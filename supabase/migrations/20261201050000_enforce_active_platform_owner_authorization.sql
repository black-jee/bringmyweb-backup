-- Make platform-owner authorization honor the same active-account barrier
-- already used by organiser ownership and sensitive review RPCs.
-- This intentionally preserves the existing password-only owner model.
begin;

create or replace function private.is_platform_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select (select private.is_active_account())
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.platform_role = 'owner'
    );
$function$;

-- CREATE OR REPLACE preserves the existing function identity and EXECUTE ACL.
-- Verify the replacement remains a SECURITY DEFINER helper with a pinned path
-- and that its active-account check is present.
do $verify$
declare
  v_function oid := 'private.is_platform_owner()'::regprocedure;
  v_definition text;
begin
  select pg_get_functiondef(v_function) into v_definition;

  if not exists (
    select 1 from pg_proc p
    where p.oid = v_function
      and p.prosecdef
      and p.provolatile = 's'
      and coalesce(p.proconfig, array[]::text[]) @> array['search_path=""']
  ) then
    raise exception 'platform_owner_helper_security_contract_invalid';
  end if;

  if position('private.is_active_account' in v_definition) = 0 then
    raise exception 'platform_owner_active_account_guard_missing';
  end if;
end;
$verify$;

commit;
