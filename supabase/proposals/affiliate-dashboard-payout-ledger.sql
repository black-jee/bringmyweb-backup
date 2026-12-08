-- PROPOSAL ONLY. Depends on affiliate-foundation and verified commission proposals.
begin;
create table private.bmw_affiliate_payouts (
 id uuid primary key default gen_random_uuid(),
 affiliate_id uuid not null references private.bmw_affiliates(id),
 amount_minor bigint not null check(amount_minor >= 50000),
 currency text not null default 'INR' check(currency='INR'),
 status text not null default 'requested' check(status in ('requested','reviewing','paid','rejected','cancelled')),
 requested_at timestamptz not null default now(),
 paid_at timestamptz,
 bank_reference text unique,
 check((status='paid' and paid_at is not null and bank_reference is not null) or
       (status<>'paid' and paid_at is null and bank_reference is null)),
 unique(id,affiliate_id)
);
create table private.bmw_affiliate_payout_items (
 payout_id uuid not null,
 affiliate_id uuid not null,
 commission_id uuid not null,
 amount_minor integer not null check(amount_minor>0),
 primary key(payout_id,commission_id),
 foreign key(payout_id,affiliate_id) references private.bmw_affiliate_payouts(id,affiliate_id)
);
alter table private.bmw_affiliate_commissions add constraint bmw_affiliate_commission_owner_unique unique(id,affiliate_id);
alter table private.bmw_affiliate_payout_items add foreign key(commission_id,affiliate_id)
 references private.bmw_affiliate_commissions(id,affiliate_id);
-- Each commission can belong to only one payout; retry/release semantics require
-- a reviewed reservation lifecycle before any request can be accepted.
create unique index bmw_affiliate_payout_item_once on private.bmw_affiliate_payout_items(commission_id);
alter table private.bmw_affiliate_payouts enable row level security;
alter table private.bmw_affiliate_payout_items enable row level security;
revoke all on private.bmw_affiliate_payouts,private.bmw_affiliate_payout_items from public,anon,authenticated,service_role;

create or replace function private.bmw_affiliate_dashboard()
returns table(affiliate_status text, referral_code text, referrals bigint, paid_referrals bigint,
 held_minor bigint, approved_minor bigint, paid_minor bigint, reversed_minor bigint,
 withdrawals_enabled boolean)
language plpgsql stable security definer set search_path='' as $$
declare v_owner uuid:=auth.uid();
begin
 if not coalesce(private.is_active_account(),false) or not exists(
  select 1 from private.bmw_affiliate_program_settings s where s.singleton and s.enabled) then return; end if;
 return query select a.status,case when a.status='active' then a.referral_code else null end,
  (select count(*) from private.bmw_affiliate_attributions t where t.affiliate_id=a.id),
  count(c.id) filter(where c.status in ('held','approved','paid')),
  coalesce(sum(c.commission_minor) filter(where c.status='held'),0),
  coalesce(sum(c.commission_minor) filter(where c.status='approved'),0),
  coalesce(sum(c.commission_minor) filter(where c.status='paid'),0),
  coalesce(sum(c.commission_minor) filter(where c.status='reversed'),0),
  false
 from private.bmw_affiliates a left join private.bmw_affiliate_commissions c on c.affiliate_id=a.id
 where a.owner_user_id=v_owner group by a.id,a.status,a.referral_code;
end;
$$;
revoke all on function private.bmw_affiliate_dashboard() from public,anon,authenticated,service_role;
-- No payout write functions or public grants yet. Do not represent approved
-- balances as withdrawable until reservation, refund, settlement and audit contracts pass.
commit;
