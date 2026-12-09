-- Testing001 acquisition history. Store direct sales and older paid upgrades too.
-- Existing earnings still require the original verified payment and webhook checks.
do $$ begin
  if to_regclass('private.bmw_test_affiliate_earnings') is null or
     to_regclass('private.bmw_test_affiliate_payout_items') is null then
    raise exception 'Testing affiliate ledger required';
  end if;
end $$;
lock table private.site_test_payment_orders, private.site_test_payment_upgrade_orders
  in share row exclusive mode;
create temporary table commercial_existing_earnings on commit drop as select * from private.bmw_test_affiliate_earnings;
create table private.commercial_test_acquisitions (
  account_id uuid primary key,
  order_id uuid not null,
  purchase_kind text not null check (purchase_kind in ('publish','upgrade')),
  paid_at timestamptz,
  captured_affiliate_id uuid,
  needs_review boolean not null default false
);
alter table private.commercial_test_acquisitions enable row level security;
revoke all on private.commercial_test_acquisitions from public,anon,authenticated,service_role;

with paid as (
  select owner_user_id, id, paid_at, 'publish' as kind from private.site_test_payment_orders where status='paid'
  union all
  select owner_user_id, id, paid_at, 'upgrade' from private.site_test_payment_upgrade_orders where status='paid'
), first_purchase as (
  select distinct on (owner_user_id) * from paid where owner_user_id is not null
  order by owner_user_id,paid_at nulls first,kind desc,id
)
insert into private.commercial_test_acquisitions(account_id,order_id,purchase_kind,paid_at,captured_affiliate_id,needs_review)
select p.owner_user_id,p.id,p.kind,p.paid_at,t.affiliate_id,p.paid_at is null
from first_purchase p left join private.bmw_affiliate_attributions t
  on t.referred_user_id=p.owner_user_id and p.kind='publish' and p.paid_at between t.attributed_at and t.expires_at;

create function private.commercial_record_test_acquisition() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  kind text := tg_argv[0];
  partner uuid;
begin
  if new.status is distinct from 'paid' or new.owner_user_id is null then return new; end if;
  if kind='publish' then
    select affiliate_id into partner from private.bmw_affiliate_attributions
      where referred_user_id=new.owner_user_id and attributed_at<=new.created_at and new.paid_at<=expires_at;
  end if;
  insert into private.commercial_test_acquisitions as a(account_id,order_id,purchase_kind,paid_at,captured_affiliate_id,needs_review)
    values(new.owner_user_id,new.id,kind,new.paid_at,partner,new.paid_at is null)
  on conflict(account_id) do update set needs_review=true
    where not a.needs_review and (a.order_id,a.purchase_kind)<>(excluded.order_id,excluded.purchase_kind)
      and (excluded.paid_at is null or excluded.paid_at<=a.paid_at);
  return new;
end $$;
revoke all on function private.commercial_record_test_acquisition() from public,anon,authenticated,service_role;
create trigger commercial_test_first_publish after insert or update of status on private.site_test_payment_orders
  for each row when (new.status='paid') execute function private.commercial_record_test_acquisition('publish');
create trigger commercial_test_first_upgrade after insert or update of status on private.site_test_payment_upgrade_orders
  for each row when (new.status='paid') execute function private.commercial_record_test_acquisition('upgrade');

-- Add a second eligibility condition to the installed evidence view. Preserve its
-- column types, existing callers, privileges and every existing verification predicate.
do $$
declare original_view text := pg_get_viewdef('private.bmw_test_affiliate_earnings'::regclass);
begin
  execute 'create or replace view private.bmw_test_affiliate_earnings with (security_invoker=true) as
    select e.* from (' || rtrim(trim(original_view),';') || ') e
    join private.commercial_test_acquisitions a on a.account_id=e.referred_user_id
      and a.order_id=e.order_id and a.captured_affiliate_id=e.affiliate_id
      and a.purchase_kind=''publish'' and not a.needs_review';
end $$;

do $$ begin
  if exists (select * from pg_temp.commercial_existing_earnings except all select * from private.bmw_test_affiliate_earnings)
     or exists (select * from private.bmw_test_affiliate_earnings except all select * from pg_temp.commercial_existing_earnings) then
    raise exception 'Existing affiliate earnings differ. Review history before installing.';
  end if;
end $$;
