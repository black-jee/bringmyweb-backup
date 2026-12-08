-- PROPOSAL ONLY; no grants or installation.
-- Depends on affiliate-owner-review.sql and preceding affiliate proposals.
begin;
create table private.bmw_affiliate_account_events (
 id bigint generated always as identity primary key,
 affiliate_id uuid not null references private.bmw_affiliates(id),
 actor_user_id uuid not null,
 previous_status text not null,
 next_status text not null,
 reason text not null check(char_length(btrim(reason)) between 5 and 500),
 occurred_at timestamptz not null default now(),
 check((previous_status='pending' and next_status in ('active','closed')) or
       (previous_status='active' and next_status in ('suspended','closed')) or
       (previous_status='suspended' and next_status in ('active','closed')))
);
alter table private.bmw_affiliate_account_events enable row level security;
revoke all on private.bmw_affiliate_account_events from public,anon,authenticated,service_role;
create function private.bmw_affiliate_transition_account(p_id uuid,p_expected text,p_next text,p_reason text)
returns text language plpgsql security definer set search_path='' as $$
declare v_account private.bmw_affiliates%rowtype;
begin
 perform private.bmw_affiliate_require_operator();
 if p_id is null or p_expected is null or p_next is null or p_reason is null
 or char_length(btrim(p_reason)) not between 5 and 500
 or not ((p_expected='pending' and p_next in ('active','closed')) or
 (p_expected='active' and p_next in ('suspended','closed')) or
 (p_expected='suspended' and p_next in ('active','closed'))) then
 raise exception 'affiliate_transition_invalid' using errcode='22023'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-affiliate:'||p_id::text,0));
 select * into v_account from private.bmw_affiliates where id=p_id for update;
 if not found or v_account.status is distinct from p_expected then
 raise exception 'affiliate_state_changed' using errcode='40001'; end if;
 if p_next='active' and not exists(select 1 from auth.users u where u.id=v_account.owner_user_id
 and (u.banned_until is null or u.banned_until<=pg_catalog.now())
 and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs d where d.user_id=u.id)) then
 raise exception 'affiliate_account_unavailable' using errcode='42501'; end if;
 -- Never close an account with unsettled financial obligations.
 if p_next='closed' and (exists(select 1 from private.bmw_affiliate_commissions c where c.affiliate_id=p_id and c.status in ('held','approved'))
 or exists(select 1 from private.bmw_affiliate_payouts p where p.affiliate_id=p_id and p.status in ('requested','reviewing'))
 or exists(select 1 from private.bmw_affiliate_recovery_debts d join private.bmw_affiliate_commissions c on c.id=d.commission_id where c.affiliate_id=p_id)) then
 raise exception 'affiliate_financial_obligations_open' using errcode='23514'; end if;
 update private.bmw_affiliates set status=p_next where id=p_id;
 insert into private.bmw_affiliate_account_events(affiliate_id,actor_user_id,previous_status,next_status,reason)
 values(p_id,auth.uid(),p_expected,p_next,btrim(p_reason));
 return p_next;
end;
$$;
revoke all on function private.bmw_affiliate_transition_account(uuid,text,text,text) from public,anon,authenticated,service_role;
commit;
