-- Testing001 only. Rate history is append-only and historical acquisitions keep 20%.
create table private.commercial_test_partner_rates (
  id bigint generated always as identity primary key,
  affiliate_id uuid not null references private.bmw_affiliates(id),
  rate_bps int not null check (rate_bps between 100 and 3000),
  starts_at timestamptz not null default clock_timestamp(),
  ends_at timestamptz,
  changed_by uuid not null,
  check (ends_at is null or ends_at>starts_at)
);
create index commercial_test_rate_effective on private.commercial_test_partner_rates(affiliate_id,starts_at desc,id desc);
alter table private.commercial_test_partner_rates enable row level security;
revoke all on private.commercial_test_partner_rates from public,anon,authenticated,service_role;

create function private.commercial_test_rate_at(partner uuid, at_time timestamptz) returns integer
language sql stable set search_path='' as $$
 select coalesce((select r.rate_bps from private.commercial_test_partner_rates r where r.affiliate_id=partner
   and r.starts_at<=at_time and (r.ends_at is null or at_time<r.ends_at)
   order by r.starts_at desc,r.id desc limit 1),2000);
$$;
create function public.commercial_test_partner_rate(p_affiliate uuid) returns int
language plpgsql stable security definer set search_path='' as $$
begin
 if not exists (select 1 from private.bmw_affiliates where id=p_affiliate and owner_user_id=auth.uid()
                and status='active' and private.is_active_account_for_write()) then
   perform private.bmw_affiliate_require_operator();
 end if;
 return private.commercial_test_rate_at(p_affiliate,statement_timestamp());
end $$;

create function public.commercial_test_set_partner_rate(p_affiliate uuid,p_rate_bps int,p_ends_at timestamptz)
returns int language plpgsql security definer set search_path='' as $$
begin
 perform private.bmw_affiliate_require_operator();
 if not exists (select 1 from private.bmw_affiliates where id=p_affiliate and status='active') then
   raise exception 'Active affiliate required';
 end if;
 insert into private.commercial_test_partner_rates(affiliate_id,rate_bps,ends_at,changed_by)
 values(p_affiliate,p_rate_bps,p_ends_at,auth.uid());
 return p_rate_bps;
end $$;
alter table private.commercial_test_acquisitions add column rate_bps int not null default 2000 check(rate_bps between 100 and 3000);
create function private.commercial_test_snapshot_rate() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.purchase_kind='publish' and new.captured_affiliate_id is not null then
   select private.commercial_test_rate_at(new.captured_affiliate_id,o.created_at) into strict new.rate_bps
     from private.site_test_payment_orders o where o.id=new.order_id;
 end if;
 return new;
end $$;
create trigger commercial_test_snapshot_rate before insert on private.commercial_test_acquisitions
 for each row execute function private.commercial_test_snapshot_rate();

do $$ declare source text:=pg_get_viewdef('private.bmw_test_affiliate_earnings'::regclass);
begin
 execute 'create or replace view private.bmw_test_affiliate_earnings with (security_invoker=true) as
   select e.affiliate_id,e.order_id,e.referred_user_id,e.paid_at,
     (o.amount_minor::bigint*a.rate_bps/10000)::int as commission_minor
   from (' || rtrim(trim(source),';') || ') e join private.commercial_test_acquisitions a on a.account_id=e.referred_user_id
   join private.site_test_payment_orders o on o.id=e.order_id';
end $$;
-- Preserve existing reserved items. New reservations must equal the verified order's exact commission.
alter table private.bmw_test_affiliate_payout_items
 drop constraint bmw_test_affiliate_payout_items_amount_minor_check,
 add constraint commercial_test_payout_amount_range check (amount_minor between 1 and 36000);
create function private.commercial_check_test_reservation() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not exists (select 1 from private.bmw_test_affiliate_earnings e join private.bmw_test_affiliate_payouts p
   on p.id=new.payout_id and p.affiliate_id=e.affiliate_id where e.order_id=new.order_id and e.commission_minor=new.amount_minor) then
   raise exception 'Commission does not match verified order';
 end if;
 return new;
end $$;
create trigger commercial_check_test_reservation before insert or update on private.bmw_test_affiliate_payout_items
 for each row execute function private.commercial_check_test_reservation();
revoke all on function private.commercial_check_test_reservation(),private.commercial_test_snapshot_rate(),private.commercial_test_rate_at(uuid,timestamptz),public.commercial_test_partner_rate(uuid),public.commercial_test_set_partner_rate(uuid,int,timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_partner_rate(uuid),public.commercial_test_set_partner_rate(uuid,int,timestamptz) to authenticated;
