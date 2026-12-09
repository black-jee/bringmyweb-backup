-- Test Mode only; install after the commercial checkout and billing proposals.
-- Existing legacy payout eligibility and balances remain untouched.
-- Commercial commission amounts are simulations on gross collected INR minor units.
-- No commercial commission is payable until the actual eligible basis, refund and
-- manual payout reconciliation contracts are approved and installed.
-- BEGIN INSTALLED DEFINITION GUARD
do $$ begin
 if md5(pg_get_functiondef('private.commercial_record_test_acquisition()'::regprocedure)) is distinct from '33f5c947832557fca9444cdac758b620'
 or md5(pg_get_functiondef('private.commercial_test_snapshot_rate()'::regprocedure)) is distinct from 'f63c6db8c1e29f7a492b20774e70a04d'
 or md5(pg_get_functiondef('private.bmw_affiliate_attribute(text)'::regprocedure)) is distinct from '8fd4e5a577a574d3b0d0fde2e93b6d16'
 then raise exception 'commercial_affiliate_baseline_changed'; end if;
 if exists(select 1 from private.commercial_test_order_terms) then
   raise exception 'commercial_affiliate_snapshot_requires_empty_terms';
 end if;
end $$;
-- END INSTALLED DEFINITION GUARD

create table private.commercial_test_affiliate_snapshots (
 order_id uuid primary key references private.commercial_test_order_terms(order_id),
 account_id uuid not null,
 affiliate_id uuid,
 rate_bps integer,
 attribution_at timestamptz,
 attribution_expires_at timestamptz,
 frozen_at timestamptz not null,
 eligibility text not null check(eligibility in ('referred','direct','prior_purchase')),
 check((eligibility='referred')=(affiliate_id is not null)),
 check((affiliate_id is null and rate_bps is null and attribution_at is null and attribution_expires_at is null)
 or (affiliate_id is not null and rate_bps is not null and rate_bps between 100 and 3000
 and attribution_at is not null and attribution_expires_at is not null
 and attribution_at<=frozen_at and attribution_expires_at>frozen_at))
);
alter table private.commercial_test_affiliate_snapshots enable row level security;
revoke all on private.commercial_test_affiliate_snapshots from public,anon,authenticated,service_role;
create trigger commercial_test_affiliate_snapshot_immutable before update or delete on private.commercial_test_affiliate_snapshots
 for each row execute function private.commercial_test_immutable_evidence();

create function private.commercial_test_freeze_affiliate()
returns trigger language plpgsql security definer set search_path='' as $$
declare partner uuid; rate int; attributed timestamptz; expires timestamptz; eligibility text:='direct';
begin
 -- Same owner barrier as acquisition and referral writes. No attribution lookup at fulfillment.
 perform pg_advisory_xact_lock(hashtextextended(new.account_id::text,0));
 if exists(select 1 from private.commercial_test_acquisitions a where a.account_id=new.account_id)
 or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=new.account_id and o.status='paid')
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=new.account_id and o.status='paid')
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=new.account_id and o.status='paid') then
   eligibility:='prior_purchase';
 else
   if exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then
     select a.id,t.attributed_at,t.expires_at into partner,attributed,expires
     from private.bmw_affiliate_attributions t join private.bmw_affiliates a on a.id=t.affiliate_id
     join auth.users u on u.id=a.owner_user_id
     where t.referred_user_id=new.account_id and t.attributed_at<=new.frozen_at and t.expires_at>new.frozen_at
      and a.owner_user_id<>new.account_id and a.status='active'
      and (u.banned_until is null or u.banned_until<=new.frozen_at)
      and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
      and not exists(select 1 from private.account_deletion_jobs j where j.user_id=a.owner_user_id)
     for share of t,a;
   end if;
   if partner is not null then
     rate:=private.commercial_test_rate_at(partner,new.frozen_at);
     eligibility:='referred';
   end if;
 end if;
 insert into private.commercial_test_affiliate_snapshots(order_id,account_id,affiliate_id,rate_bps,attribution_at,attribution_expires_at,frozen_at,eligibility)
 values(new.order_id,new.account_id,partner,rate,attributed,expires,new.frozen_at,eligibility);
 return new;
end $$;
create trigger commercial_test_freeze_affiliate after insert on private.commercial_test_order_terms
 for each row execute function private.commercial_test_freeze_affiliate();
revoke all on function private.commercial_test_freeze_affiliate() from public,anon,authenticated,service_role;

-- Block attaching a referral to an account with a completed acquisition or an open order.
-- A safely cancelled never-claimed order does not consume first-purchase eligibility.
create or replace function private.bmw_affiliate_attribute(p_code text)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_affiliate uuid; v_owner uuid; v_created timestamptz;
begin
 if v_user is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'affiliate_account_unavailable' using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(v_user::text,0));
 if not exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then return false; end if;
 if p_code is null or p_code !~ '^[A-Z0-9]{12,32}$' then return false; end if;
 if exists(select 1 from private.commercial_test_acquisitions a where a.account_id=v_user)
 or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=v_user and o.status in ('pending','requesting','provider_unknown','created','paid'))
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=v_user and o.status in ('reserved','provider_unknown','created','paid'))
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_user and o.status in ('pending','requesting','provider_unknown','created','paid')) then return false; end if;
 select created_at into v_created from auth.users where id=v_user;
 if v_created is null or v_created<now()-interval '24 hours' then return false; end if;
 select a.id,a.owner_user_id into v_affiliate,v_owner
 from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id
 where a.referral_code=p_code and a.status='active'
 and (u.banned_until is null or u.banned_until<=now())
 and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs d where d.user_id=a.owner_user_id)
 for share of a;
 if v_affiliate is null or v_owner=v_user then return false; end if;
 insert into private.bmw_affiliate_attributions(referred_user_id,affiliate_id,attributed_at,expires_at)
 values(v_user,v_affiliate,now(),now()+interval '30 days') on conflict(referred_user_id) do nothing;
 return found;
end $$;

create or replace function private.commercial_test_snapshot_rate()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.purchase_kind='publish' and new.captured_affiliate_id is not null then
   if exists(select 1 from private.commercial_test_affiliate_snapshots s where s.order_id=new.order_id) then
     select s.rate_bps into strict new.rate_bps from private.commercial_test_affiliate_snapshots s
      where s.order_id=new.order_id and s.account_id=new.account_id and s.affiliate_id=new.captured_affiliate_id and s.eligibility='referred';
   else
     select private.commercial_test_rate_at(new.captured_affiliate_id,o.created_at) into strict new.rate_bps
      from private.site_test_payment_orders o where o.id=new.order_id;
   end if;
 end if;
 return new;
end $$;

create or replace function private.commercial_record_test_acquisition()
returns trigger language plpgsql security definer set search_path='' as $$
declare kind text:=tg_argv[0]; partner uuid; needs_manual_review boolean; snap private.commercial_test_affiliate_snapshots%rowtype; first_evidence timestamptz; observed_payments int;
begin
 if new.status is distinct from 'paid' or new.owner_user_id is null then return new; end if;
 needs_manual_review:=new.paid_at is null;
 if kind='publish' then
   if new.commercial_terms_id is not null then
     select * into strict snap from private.commercial_test_affiliate_snapshots s
       where s.order_id=new.id and s.account_id=new.owner_user_id;
     partner:=snap.affiliate_id;
     select min(e.event_created_at),count(distinct e.provider_payment_id)::int into first_evidence,observed_payments
       from private.site_test_payment_webhook_events e where e.order_id=new.id
       and e.verification_source in ('webhook','checkout_api','reconciliation_api')
       and e.processing_status in ('received','processed');
     -- Event observation is not a guaranteed provider capture timestamp. An event after
     -- referral expiry or before attribution requires review rather than automatic credit.
     if snap.eligibility='referred' and (first_evidence is null or observed_payments<>1
       or first_evidence<snap.attribution_at or first_evidence>snap.attribution_expires_at
       or first_evidence>new.paid_at) then needs_manual_review:=true; end if;
   else
     select affiliate_id into partner from private.bmw_affiliate_attributions
       where referred_user_id=new.owner_user_id and attributed_at<=new.created_at and new.paid_at<=expires_at;
   end if;
 end if;
 insert into private.commercial_test_acquisitions as a(account_id,order_id,purchase_kind,paid_at,captured_affiliate_id,needs_review)
 values(new.owner_user_id,new.id,kind,new.paid_at,partner,needs_manual_review)
 on conflict(account_id) do update set needs_review=true
 where not a.needs_review and (a.order_id,a.purchase_kind)<>(excluded.order_id,excluded.purchase_kind)
 and (excluded.paid_at is null or excluded.paid_at<=a.paid_at);
 return new;
end $$;

-- A candidate is not payout eligibility. Use historical evidence, never current site status,
-- current affiliate rate, a later referral, or the latest renewal price.
create view private.commercial_test_affiliate_candidates with (security_invoker=true) as
 select a.captured_affiliate_id affiliate_id,a.order_id,a.paid_at,t.amount_minor,t.duration_days,t.package_id,
 a.rate_bps,case when a.needs_review or ev.capture_count<>1 or not ev.processed_match
  or not coalesce(s.rate_bps=a.rate_bps,false)
  or ev.first_event<s.attribution_at or ev.first_event>s.attribution_expires_at
  or ev.first_event>a.paid_at or ev.first_event>statement_timestamp()
  or coalesce(ev.review_ticket,false)
  or exists(select 1 from private.site_test_payment_orders earlier where earlier.owner_user_id=a.account_id
     and earlier.id<>o.id and earlier.status='paid' and (earlier.paid_at is null or earlier.paid_at<=a.paid_at))
  or exists(select 1 from private.site_test_payment_upgrade_orders earlier where earlier.owner_user_id=a.account_id
     and earlier.status='paid' and (earlier.paid_at is null or earlier.paid_at<=a.paid_at))
  then null else (t.amount_minor::bigint*a.rate_bps/10000)::integer end gross_simulated_commission_minor,
 case when a.needs_review or ev.capture_count<>1 or not ev.processed_match or coalesce(ev.review_ticket,false)
  or not coalesce(s.rate_bps=a.rate_bps,false)
  or ev.first_event<s.attribution_at or ev.first_event>s.attribution_expires_at
  or ev.first_event>a.paid_at or ev.first_event>statement_timestamp()
  or exists(select 1 from private.site_test_payment_orders earlier where earlier.owner_user_id=a.account_id
     and earlier.id<>o.id and earlier.status='paid' and (earlier.paid_at is null or earlier.paid_at<=a.paid_at))
  or exists(select 1 from private.site_test_payment_upgrade_orders earlier where earlier.owner_user_id=a.account_id
     and earlier.status='paid' and (earlier.paid_at is null or earlier.paid_at<=a.paid_at))
  then 'payment_review' else 'basis_and_refund_validation_required' end candidate_status,
 false payable
 from private.commercial_test_acquisitions a
 join private.commercial_test_affiliate_snapshots s on s.order_id=a.order_id and s.account_id=a.account_id
   and s.affiliate_id=a.captured_affiliate_id and s.eligibility='referred'
 join private.commercial_test_order_terms t on t.order_id=a.order_id and t.account_id=a.account_id and t.payment_mode='test'
 join private.site_test_payment_orders o on o.id=t.order_id and o.commercial_terms_id=t.order_id
   and o.owner_user_id=t.account_id and o.project_id=t.project_id and o.plan_id=t.plan_id
   and o.client_request_id=t.request_id and o.amount_minor=t.amount_minor and o.currency=t.currency and o.duration_days=t.duration_days
 join private.commercial_test_settlements c on c.order_id=o.id and c.provider_order_id=o.provider_order_id
   and c.provider_payment_id=o.provider_payment_id and c.paid_at=o.paid_at and c.duration_days=t.duration_days
   and c.version_id=o.finalized_version_id and c.expires_at=c.starts_at+make_interval(hours=>c.duration_days*24)
 join private.bmw_affiliates f on f.id=s.affiliate_id and f.owner_user_id<>a.account_id
 cross join lateral (
  select count(distinct e.provider_payment_id)::int capture_count,min(e.event_created_at) first_event,
   coalesce(bool_or(e.provider_payment_id=o.provider_payment_id and e.processing_status='processed' and e.processed_at is not null),false) processed_match,
   coalesce(bool_or(k.id is not null),false) review_ticket
  from private.site_test_payment_webhook_events e
  left join private.site_customer_support_tickets k on k.test_refund_payment_id=e.provider_payment_id and k.owner_user_id=a.account_id
  where e.order_id=o.id and e.verification_source in ('webhook','checkout_api','reconciliation_api')
   and e.processing_status in ('received','processed')
 ) ev
 where a.purchase_kind='publish' and a.paid_at=o.paid_at and o.status='paid' and o.verification_status='verified'
  and o.webhook_status='processed' and o.replaced_by is null and o.provider_order_id is not null and o.provider_payment_id is not null
  and o.paid_at<=statement_timestamp();
revoke all on private.commercial_test_affiliate_candidates from public,anon,authenticated,service_role;

create function public.commercial_test_my_affiliate_candidates(p_limit integer default 50)
returns jsonb language plpgsql security definer set search_path='' as $$
declare partner uuid;
begin
 partner:=private.bmw_test_affiliate_my_active();
 return (select coalesce(jsonb_agg(to_jsonb(x)-'affiliate_id' order by x.paid_at desc,x.order_id),'[]'::jsonb)
 from (select c.* from private.commercial_test_affiliate_candidates c where c.affiliate_id=partner order by c.paid_at desc,c.order_id limit least(greatest(coalesce(p_limit,50),1),100)) x);
end $$;
revoke all on function public.commercial_test_my_affiliate_candidates(integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_my_affiliate_candidates(integer) to authenticated;
