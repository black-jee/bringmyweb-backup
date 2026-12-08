-- PROPOSAL ONLY; requires disposable fixture validation and deletion review.
-- Depends on affiliate-foundation.sql and existing private.is_active_account_for_write().
begin;
create or replace function private.bmw_affiliate_register()
returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
begin
  if not coalesce(private.is_active_account_for_write(),false) then
    raise exception 'affiliate_account_unavailable' using errcode='42501';
  end if;
  if not exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then
    raise exception 'affiliate_program_disabled' using errcode='42501';
  end if;
  insert into private.bmw_affiliates(owner_user_id,referral_code)
    values(v_user,upper(replace(pg_catalog.gen_random_uuid()::text,'-','')))
    on conflict(owner_user_id) do nothing;
  select id into v_id from private.bmw_affiliates where owner_user_id=v_user;
  return v_id;
end;
$$;
create or replace function private.bmw_affiliate_attribute(p_code text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  v_user uuid := auth.uid();
  v_affiliate uuid;
  v_owner uuid;
  v_created timestamptz;
begin
  if not coalesce(private.is_active_account_for_write(),false) then
    raise exception 'affiliate_account_unavailable' using errcode='42501';
  end if;
  if not exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then
    return false;
  end if;
  if p_code is null or p_code !~ '^[A-Z0-9]{12,32}$' then return false; end if;
  -- Only newly created accounts may claim a referral. Existing customers
  -- cannot retroactively attach a code; first attribution is immutable.
  select created_at into v_created from auth.users where id=v_user;
  if v_created is null or v_created < pg_catalog.now()-interval '24 hours' then return false; end if;
  select a.id,a.owner_user_id into v_affiliate,v_owner
    from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id
    where a.referral_code=p_code and a.status='active'
      and (u.banned_until is null or u.banned_until<=pg_catalog.now())
      and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
      and not exists(select 1 from private.account_deletion_jobs d where d.user_id=a.owner_user_id)
    for share of a;
  if v_affiliate is null or v_owner=v_user then return false; end if;
  insert into private.bmw_affiliate_attributions(referred_user_id,affiliate_id,attributed_at,expires_at)
    values(v_user,v_affiliate,pg_catalog.now(),pg_catalog.now()+interval '30 days')
    on conflict(referred_user_id) do nothing;
  return found;
end;
$$;
revoke all on function private.bmw_affiliate_register() from public,anon,authenticated,service_role;
revoke all on function private.bmw_affiliate_attribute(text) from public,anon,authenticated,service_role;
-- No exposed RPC or grants until payment eligibility, account deletion and
-- rate limiting are validated. The 24-hour signup claim window is provisional.
commit;
