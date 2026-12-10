-- Proposal only. Owner can apply a time-limited partner-specific rate (0–50%).
-- A latest disabled or expired revision falls back to the plan rate; old
-- revisions never become active again. No existing order is repriced.
create table private.finance_v2_affiliate_rate_revisions(
 id uuid primary key default gen_random_uuid(),
 affiliate_id uuid not null references private.bmw_affiliates(id),
 revision integer not null check(revision>0),
 rate_bps integer not null check(rate_bps between 0 and 5000),
 enabled boolean not null, expires_at timestamptz not null check(isfinite(expires_at)),
 reason text not null check(length(reason) between 5 and 500),
 changed_by uuid not null, created_at timestamptz not null default clock_timestamp(),
 unique(affiliate_id,revision)
);
alter table private.finance_v2_affiliate_rate_revisions enable row level security;
revoke all on private.finance_v2_affiliate_rate_revisions from public,anon,authenticated,service_role;
create trigger finance_v2_rate_immutable before update or delete on private.finance_v2_affiliate_rate_revisions
for each row execute function private.finance_v2_refund_immutable();
alter table private.finance_v2_affiliate_snapshots add column override_revision_id uuid references private.finance_v2_affiliate_rate_revisions(id);

create function public.finance_v2_owner_save_affiliate_rate(p_affiliate uuid,p_expected_revision integer,p_rate_bps integer,p_enabled boolean,p_expires timestamptz,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); previous integer; r private.finance_v2_affiliate_rate_revisions%rowtype; at_time timestamptz;
begin
 if not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_owner_unavailable' using errcode='42501';end if;
 if p_affiliate is null or p_expected_revision is null or p_expected_revision<0 or p_rate_bps is null or p_rate_bps not between 0 and 5000 or p_enabled is null or p_expires is null or not isfinite(p_expires) or p_reason is null or length(trim(p_reason)) not between 5 and 500 then raise exception 'finance_v2_rate_invalid' using errcode='22023';end if;
 -- Lock affiliate row before partner-specific advisory lock, matching snapshot order.
 perform 1 from private.bmw_affiliates a where a.id=p_affiliate and (not p_enabled or a.status='active') for share;
 if not found then raise exception 'finance_v2_affiliate_unavailable' using errcode='55000';end if;
 perform pg_advisory_xact_lock(hashtextextended('finance_v2_affiliate_rate:'||p_affiliate::text,0));
 at_time:=clock_timestamp();
 if p_enabled and (p_expires<=at_time or p_expires>at_time+interval '365 days') then raise exception 'finance_v2_rate_expiry_invalid' using errcode='22023';end if;
 select coalesce(max(revision),0) into previous from private.finance_v2_affiliate_rate_revisions where affiliate_id=p_affiliate;
 if previous<>p_expected_revision then raise exception 'finance_v2_rate_revision_conflict' using errcode='40001';end if;
 insert into private.finance_v2_affiliate_rate_revisions(affiliate_id,revision,rate_bps,enabled,expires_at,reason,changed_by)
 values(p_affiliate,previous+1,p_rate_bps,p_enabled,p_expires,trim(p_reason),actor) returning * into r;
 return jsonb_build_object('id',r.id,'affiliate_id',r.affiliate_id,'revision',r.revision,'rate_bps',r.rate_bps,'enabled',r.enabled,'expires_at',r.expires_at);
end $$;
revoke all on function public.finance_v2_owner_save_affiliate_rate(uuid,integer,integer,boolean,timestamptz,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_save_affiliate_rate(uuid,integer,integer,boolean,timestamptz,text) to authenticated;

create function public.finance_v2_owner_affiliate_rates(p_limit integer default 50,p_offset integer default 0) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); rows jsonb;
begin
 if not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_owner_unavailable' using errcode='42501';end if;
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 10000 then raise exception 'finance_v2_rate_page_invalid' using errcode='22023';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.affiliate_id),'[]'::jsonb) into rows from (
 select a.id as affiliate_id,a.referral_code,a.status,coalesce(r.revision,0) as revision,r.rate_bps,r.expires_at,coalesce(r.enabled and r.expires_at>clock_timestamp(),false) as active_override
 from private.bmw_affiliates a left join lateral(select v.* from private.finance_v2_affiliate_rate_revisions v where v.affiliate_id=a.id order by v.revision desc limit 1) r on true
 order by a.id limit p_limit offset p_offset) x;
 return rows;
end $$;
revoke all on function public.finance_v2_owner_affiliate_rates(integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_affiliate_rates(integer,integer) to authenticated;

create or replace function private.finance_v2_freeze_affiliate(p_order uuid,p_account uuid) returns jsonb
language plpgsql set search_path='' as $$
declare o private.finance_v2_orders%rowtype; s private.finance_v2_affiliate_snapshots%rowtype;
 partner uuid; override_row private.finance_v2_affiliate_rate_revisions%rowtype; attributed timestamptz; expires timestamptz; rate int:=0; eligibility text:='direct'; at_time timestamptz;
begin
 if p_account is null then raise exception 'finance_v2_affiliate_identity_required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_account::text,0));
 select * into o from private.finance_v2_orders where id=p_order and account_id=p_account for update;
 if not found then raise exception 'finance_v2_affiliate_order_not_owned' using errcode='42501';end if;
 select * into s from private.finance_v2_affiliate_snapshots where order_id=o.id;
 if found then return to_jsonb(s);end if;
 if o.status<>'reserved' or o.payment_mode<>'test' or exists(select 1 from private.finance_v2_provider_orders where order_id=o.id) then raise exception 'finance_v2_affiliate_freeze_before_provider' using errcode='55000';end if;
 at_time:=clock_timestamp();
 if private.finance_v2_prior_acquisition(p_account,o.id) then eligibility:='prior_purchase';
 elsif exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then
  select a.id,t.attributed_at,t.expires_at into partner,attributed,expires
  from private.bmw_affiliate_attributions t join private.bmw_affiliates a on a.id=t.affiliate_id join auth.users u on u.id=a.owner_user_id
  where t.referred_user_id=p_account and t.attributed_at<=at_time and t.expires_at>at_time
  and a.owner_user_id<>p_account and a.status='active'
  and (u.banned_until is null or u.banned_until<=at_time)
  and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
  and not exists(select 1 from private.account_deletion_jobs j where j.user_id=a.owner_user_id)
  for share of t,a;
  if partner is not null then
   perform pg_advisory_xact_lock(hashtextextended('finance_v2_affiliate_rate:'||partner::text,0));
   at_time:=clock_timestamp();
   if expires<=at_time then partner:=null;attributed:=null;expires:=null;
   else
    select * into override_row from private.finance_v2_affiliate_rate_revisions where affiliate_id=partner order by revision desc limit 1;
    rate:=o.affiliate_bps;
    if override_row.enabled and override_row.expires_at>at_time then rate:=override_row.rate_bps;else override_row.id:=null;end if;
    if rate>0 then eligibility:='referred';else partner:=null;attributed:=null;expires:=null;override_row.id:=null;end if;
   end if;
  end if;
 end if;
 insert into private.finance_v2_affiliate_snapshots(order_id,account_id,affiliate_id,rate_bps,eligibility,attribution_at,attribution_expires_at,frozen_at,override_revision_id)
 values(o.id,p_account,partner,rate,eligibility,attributed,expires,at_time,override_row.id) returning * into s;
 return to_jsonb(s);
end $$;

-- Attribution remains first-purchase-only; no payout authorization.
