-- Exceptional commission is frozen only on a commercial first acquisition.
-- Ordinary legacy rate lookups remain unchanged; actual payout is not enabled.
create table private.commercial_test_exception_rate_release(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.commercial_test_exception_rate_release values(true,false);
alter table private.commercial_test_exception_rate_release enable row level security;
revoke all on private.commercial_test_exception_rate_release from public,anon,authenticated,service_role;
alter table private.commercial_test_affiliate_snapshots
 drop constraint commercial_test_affiliate_snapshots_check1,
 add column exception_rate_id uuid references private.commercial_test_exception_rates(id),
 add constraint commercial_test_affiliate_snapshots_check1 check(
 (affiliate_id is null and rate_bps is null and attribution_at is null and attribution_expires_at is null and exception_rate_id is null)
 or (affiliate_id is not null and rate_bps is not null
 and ((rate_bps between 100 and 3000 and exception_rate_id is null) or (rate_bps between 3001 and 5000 and exception_rate_id is not null))
 and attribution_at is not null and attribution_expires_at is not null and attribution_at<=frozen_at and attribution_expires_at>frozen_at));
alter table private.commercial_test_acquisitions drop constraint commercial_test_acquisitions_rate_bps_check,
 add constraint commercial_test_acquisitions_rate_bps_check check(rate_bps between 100 and 5000);
create function private.commercial_test_guard_exception_rate_snapshot()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.exception_rate_id is null then return new;end if;
 if not exists(select 1 from private.commercial_test_exception_rates e where e.id=new.exception_rate_id and e.affiliate_id=new.affiliate_id and e.rate_bps=new.rate_bps
 and e.starts_at<=new.frozen_at and (e.ends_at is null or e.ends_at>new.frozen_at)
 and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='rate' and r.exception_id=e.id and r.revoked_at<=new.frozen_at))
 then raise exception 'exception_rate_snapshot_mismatch';end if;
 return new;
end $$;
create trigger commercial_test_guard_exception_rate_snapshot before insert on private.commercial_test_affiliate_snapshots
 for each row execute function private.commercial_test_guard_exception_rate_snapshot();
revoke all on function private.commercial_test_guard_exception_rate_snapshot() from public,anon,authenticated,service_role;
-- Alphabetically after the existing before-insert commercial_test_snapshot_rate trigger.
create function private.commercial_test_validate_exception_acquisition()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.rate_bps>3000 and not exists(select 1 from private.commercial_test_affiliate_snapshots s
 where s.order_id=new.order_id and s.account_id=new.account_id and s.affiliate_id=new.captured_affiliate_id and s.rate_bps=new.rate_bps and s.exception_rate_id is not null and new.purchase_kind='publish')
 then raise exception 'exception_acquisition_rate_not_frozen';end if;
 return new;
end $$;
create trigger commercial_test_validate_exception_acquisition before insert or update on private.commercial_test_acquisitions
 for each row execute function private.commercial_test_validate_exception_acquisition();
revoke all on function private.commercial_test_validate_exception_acquisition() from public,anon,authenticated,service_role;
create or replace function private.commercial_test_freeze_affiliate()
returns trigger language plpgsql security definer set search_path='' as $$
declare partner uuid; rate int; exceptional uuid; attributed timestamptz; expires timestamptz; eligibility text:='direct';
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
     perform pg_advisory_xact_lock(hashtextextended('commercial-exception-rate:'||partner::text,0));
     if exists(select 1 from private.commercial_test_exception_rate_release where singleton and enabled) then
       select e.exception_id,e.rate_bps into exceptional,rate from private.commercial_test_exception_rate_at(partner,new.frozen_at) e;
     end if;
     if exceptional is null then rate:=private.commercial_test_rate_at(partner,new.frozen_at);end if;
     eligibility:='referred';
   end if;
 end if;
 insert into private.commercial_test_affiliate_snapshots(order_id,account_id,affiliate_id,rate_bps,attribution_at,attribution_expires_at,frozen_at,eligibility,exception_rate_id)
 values(new.order_id,new.account_id,partner,rate,attributed,expires,new.frozen_at,eligibility,exceptional);
 return new;
end $$;
