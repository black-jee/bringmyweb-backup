-- Production-only first-owner bootstrap. Forward-only; do not apply to Testing001.
-- The Edge Function verifies the signed JWT (including aal2) before invoking this
-- service-role-only atomic claim. Auth user metadata is never consulted.

begin;

create or replace function public.claim_initial_platform_owner(p_user_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_email text;
begin
  if coalesce(auth.role(), '') <> 'service_role' or auth.uid() is not null then
    raise exception 'service_role_required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'owner_identity_required' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bringmyweb:production:first-owner:v1', 0));

  select lower(account.email)
    into v_email
    from auth.users account
   where account.id = p_user_id
     and account.email_confirmed_at is not null
     and (account.banned_until is null or account.banned_until <= pg_catalog.now())
     and coalesce(account.is_sso_user, false) = false
   for update;

  if v_email is distinct from 'bhavishyanamdeo23@gmail.com' then
    raise exception 'verified_primary_owner_identity_required' using errcode = '42501';
  end if;

  if exists (select 1 from public.profiles profile where profile.platform_role = 'owner') then
    raise exception 'initial_owner_already_claimed' using errcode = '23505';
  end if;

  update public.profiles
     set platform_role = 'owner',
         updated_at = pg_catalog.statement_timestamp()
   where id = p_user_id
     and platform_role = 'member';

  if not found then
    raise exception 'default_member_profile_required' using errcode = '42501';
  end if;

  return true;
end;
$function$;

revoke all on function public.claim_initial_platform_owner(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.claim_initial_platform_owner(uuid) to service_role;

comment on function public.claim_initial_platform_owner(uuid) is
  'One-time Production owner claim. Service-role only; callable only by the Production bootstrap Edge Function after cryptographic JWT AAL2 and verified-email checks.';

commit;
