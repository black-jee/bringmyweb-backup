-- Private, Test Mode gross-basis accounting simulation ONLY.
-- Install after commercial-test-affiliate-candidates.sql, before enabling any commercial payouts.
-- This is deliberately not connected to existing payout RPCs, actual transfers, refund APIs,
-- or Live Mode. An authorized verified-event adapter and approved eligible basis are required.
-- Low-value Flex/exceptional captures and frozen premium rates use the same non-payable candidate evidence.
-- This widens only the simulation ledger; the ordinary catalogue and payout minimum remain unchanged.
create table private.commercial_test_commission_simulations(
 order_id uuid primary key references private.commercial_test_order_terms(order_id),
 affiliate_id uuid not null,
 captured_minor integer not null check(captured_minor between 1 and 10000000),
 rate_bps integer not null check(rate_bps between 100 and 5000),
 basis text not null check(basis='gross_test_simulation_v1'),
 recorded_at timestamptz not null,
 unique(order_id,affiliate_id)
);
create table private.commercial_test_refund_simulations(
 adjustment_id text primary key check(adjustment_id ~ '^rfnd_[A-Za-z0-9_-]{1,120}$'),
 order_id uuid not null references private.commercial_test_commission_simulations(order_id),
 provider_payment_id text not null check(provider_payment_id ~ '^pay_[A-Za-z0-9_-]{1,120}$'),
 amount_minor integer not null check(amount_minor>0),
 observed_at timestamptz not null,
 recorded_at timestamptz not null,
 check(observed_at<=recorded_at)
);
create table private.commercial_test_payout_simulations(
 id uuid primary key default gen_random_uuid(),
 affiliate_id uuid not null,
 request_id uuid not null,
 amount_minor bigint not null check(amount_minor>=50000),
 commission_count bigint not null check(commission_count>0),
 refund_count bigint not null check(refund_count>=0),
 net_at_request bigint not null check(net_at_request>=amount_minor),
 already_recorded_minor bigint not null check(already_recorded_minor>=0),
 status text not null check(status in ('requested','reviewing','rejected','recorded_simulated')),
 requested_at timestamptz not null,
 resolved_at timestamptz,
 simulated_reference text unique,
 unique(affiliate_id,request_id),
 check((status in ('rejected','recorded_simulated'))=(resolved_at is not null)),
 check((status='recorded_simulated')=(simulated_reference is not null)),
 check(simulated_reference is null or simulated_reference ~ '^SIM-[A-Z0-9_-]{8,100}$'),
 check(amount_minor=net_at_request-already_recorded_minor)
);
create unique index commercial_test_one_simulated_payout on private.commercial_test_payout_simulations(affiliate_id)
 where status in ('requested','reviewing');
alter table private.commercial_test_commission_simulations enable row level security;
alter table private.commercial_test_refund_simulations enable row level security;
alter table private.commercial_test_payout_simulations enable row level security;
revoke all on private.commercial_test_commission_simulations,private.commercial_test_refund_simulations,private.commercial_test_payout_simulations from public,anon,authenticated,service_role;
create trigger commercial_test_commission_simulation_immutable before update or delete on private.commercial_test_commission_simulations
 for each row execute function private.commercial_test_immutable_evidence();
create trigger commercial_test_refund_simulation_immutable before update or delete on private.commercial_test_refund_simulations
 for each row execute function private.commercial_test_immutable_evidence();

-- Gross amount less cumulative refunded amount, then round down exactly once.
-- Never round each individual refund independently.
create view private.commercial_test_commission_simulation_balances with (security_invoker=true) as
 select c.order_id,c.affiliate_id,c.captured_minor,c.rate_bps,
 coalesce(r.refunded_minor,0) refunded_minor,
 c.captured_minor::bigint*c.rate_bps/10000 original_minor,
 (c.captured_minor-coalesce(r.refunded_minor,0))*c.rate_bps/10000 net_minor,
 c.captured_minor::bigint*c.rate_bps/10000-(c.captured_minor-coalesce(r.refunded_minor,0))*c.rate_bps/10000 reversed_minor,
 coalesce(r.refund_count,0) refund_count,
 coalesce(v.candidate_status='basis_and_refund_validation_required' and v.amount_minor=c.captured_minor and v.rate_bps=c.rate_bps and v.payable=false and v.gross_simulated_commission_minor=c.captured_minor::bigint*c.rate_bps/10000,false) evidence_clear
 from private.commercial_test_commission_simulations c
 left join private.commercial_test_affiliate_candidates v on v.order_id=c.order_id and v.affiliate_id=c.affiliate_id
 left join lateral (select sum(f.amount_minor) refunded_minor,count(*) refund_count
  from private.commercial_test_refund_simulations f where f.order_id=c.order_id) r on true;
revoke all on private.commercial_test_commission_simulation_balances from public,anon,authenticated,service_role;

create function private.commercial_test_simulation_balance(p_affiliate uuid)
returns table(commission_count bigint,refund_count bigint,original_minor bigint,reversed_minor bigint,
 net_minor bigint,recorded_minor bigint,reserved_minor bigint,available_minor bigint,recovery_debt_minor bigint,review_required boolean)
language sql stable set search_path='' as $$
 with c as (select count(*) n,coalesce(sum(b.refund_count),0)::bigint refunds,
   coalesce(sum(b.original_minor),0)::bigint original,coalesce(sum(b.reversed_minor),0)::bigint reversed,
   coalesce(sum(b.net_minor),0)::bigint net,coalesce(bool_or(not b.evidence_clear),false) review
   from private.commercial_test_commission_simulation_balances b where b.affiliate_id=p_affiliate),
 p as (select coalesce(sum(x.amount_minor) filter(where x.status='recorded_simulated'),0)::bigint recorded,
   coalesce(sum(x.amount_minor) filter(where x.status in ('requested','reviewing')),0)::bigint reserved
   from private.commercial_test_payout_simulations x where x.affiliate_id=p_affiliate)
 select c.n,c.refunds,c.original,c.reversed,c.net,p.recorded,p.reserved,
  case when c.review then 0 else greatest(c.net-p.recorded-p.reserved,0) end,
  greatest(p.recorded-c.net,0),c.review
 from c cross join p
$$;
revoke all on function private.commercial_test_simulation_balance(uuid) from public,anon,authenticated,service_role;

create function private.commercial_test_simulation_add_commission(p_order uuid)
returns boolean language plpgsql set search_path='' as $$
declare c record; existing private.commercial_test_commission_simulations%rowtype;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'simulation_requires_read_committed' using errcode='40001'; end if;
 select * into strict c from private.commercial_test_affiliate_candidates v where v.order_id=p_order;
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-simulation:'||c.affiliate_id::text,0));
 select * into existing from private.commercial_test_commission_simulations s where s.order_id=p_order;
 if found then
   if (existing.affiliate_id,existing.captured_minor,existing.rate_bps) is distinct from (c.affiliate_id,c.amount_minor,c.rate_bps) then raise exception 'simulation_commission_identity_conflict'; end if;
   return false;
 end if;
 select * into strict c from private.commercial_test_affiliate_candidates v where v.order_id=p_order;
 if c.candidate_status is distinct from 'basis_and_refund_validation_required' or c.gross_simulated_commission_minor is distinct from (c.amount_minor::bigint*c.rate_bps/10000)::integer or c.payable is distinct from false then
   raise exception 'simulation_commission_requires_review';
 end if;
 insert into private.commercial_test_commission_simulations values(p_order,c.affiliate_id,c.amount_minor,c.rate_bps,'gross_test_simulation_v1',clock_timestamp());
 return true;
end $$;
revoke all on function private.commercial_test_simulation_add_commission(uuid) from public,anon,authenticated,service_role;

-- Synthetic processed refund fact. The future verified adapter must independently establish
-- provider mode, payment association, currency, amount and processed status. This private
-- function accepts no user-supplied refund claim and must not be exposed as a public RPC.
create function private.commercial_test_simulation_record_refund(
 p_adjustment text,p_order uuid,p_payment text,p_amount int,p_observed timestamptz
) returns boolean language plpgsql set search_path='' as $$
declare c private.commercial_test_commission_simulations%rowtype; f private.commercial_test_refund_simulations%rowtype; paid timestamptz; cumulative bigint;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'simulation_requires_read_committed' using errcode='40001'; end if;
 if p_adjustment is null or p_adjustment !~ '^rfnd_[A-Za-z0-9_-]{1,120}$' or p_payment is null or p_amount is null or p_amount<=0 or p_observed is null or p_observed>clock_timestamp() then raise exception 'simulation_refund_invalid'; end if;
 select * into strict c from private.commercial_test_commission_simulations where order_id=p_order;
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-simulation:'||c.affiliate_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-refund:'||p_adjustment,0));
 select * into f from private.commercial_test_refund_simulations where adjustment_id=p_adjustment;
 if found then
   if (f.order_id,f.provider_payment_id,f.amount_minor,f.observed_at) is distinct from (p_order,p_payment,p_amount,p_observed) then raise exception 'simulation_refund_identity_conflict'; end if;
   return false;
 end if;
 select o.paid_at into strict paid from private.site_test_payment_orders o join private.commercial_test_settlements s on s.order_id=o.id
 where o.id=p_order and o.commercial_terms_id=p_order and o.status='paid' and o.verification_status='verified'
 and o.provider_payment_id=p_payment and s.provider_payment_id=p_payment and s.provider_order_id=o.provider_order_id
 and s.paid_at=o.paid_at and o.amount_minor=c.captured_minor and o.currency='INR';
 if p_observed<paid then raise exception 'simulation_refund_before_capture'; end if;
 select coalesce(sum(amount_minor),0) into cumulative from private.commercial_test_refund_simulations where order_id=p_order;
 if cumulative+p_amount>c.captured_minor then raise exception 'simulation_refund_exceeds_capture'; end if;
 insert into private.commercial_test_refund_simulations values(p_adjustment,p_order,p_payment,p_amount,p_observed,clock_timestamp());
 return true;
end $$;
revoke all on function private.commercial_test_simulation_record_refund(text,uuid,text,integer,timestamptz) from public,anon,authenticated,service_role;

create function private.commercial_test_guard_simulated_payout()
returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' then raise exception 'simulation_payout_retained'; end if;
 if (to_jsonb(old)-'status'-'resolved_at'-'simulated_reference') is distinct from (to_jsonb(new)-'status'-'resolved_at'-'simulated_reference') then
   raise exception 'simulation_payout_facts_immutable';
 end if;
 if not ((old.status='requested' and new.status in ('reviewing','rejected')) or (old.status='reviewing' and new.status in ('recorded_simulated','rejected'))) then
   raise exception 'simulation_payout_invalid_transition';
 end if;
 return new;
end $$;
create trigger commercial_test_guard_simulated_payout before update or delete on private.commercial_test_payout_simulations
 for each row execute function private.commercial_test_guard_simulated_payout();
revoke all on function private.commercial_test_guard_simulated_payout() from public,anon,authenticated,service_role;

create function private.commercial_test_simulation_request_payout(p_affiliate uuid,p_request uuid)
returns uuid language plpgsql set search_path='' as $$
declare b record; p uuid;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'simulation_requires_read_committed' using errcode='40001'; end if;
 if p_affiliate is null or p_request is null then raise exception 'simulation_payout_identity_required'; end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-simulation:'||p_affiliate::text,0));
 select id into p from private.commercial_test_payout_simulations where affiliate_id=p_affiliate and request_id=p_request;
 if found then return p; end if;
 if exists(select 1 from private.commercial_test_payout_simulations where affiliate_id=p_affiliate and status in ('requested','reviewing')) then raise exception 'simulation_payout_already_reserved'; end if;
 select * into b from private.commercial_test_simulation_balance(p_affiliate);
 if b.review_required then raise exception 'simulation_payout_review_required'; end if;
 if b.available_minor<50000 then raise exception 'simulation_minimum_500'; end if;
 insert into private.commercial_test_payout_simulations(affiliate_id,request_id,amount_minor,commission_count,refund_count,net_at_request,already_recorded_minor,status,requested_at)
 values(p_affiliate,p_request,b.available_minor,b.commission_count,b.refund_count,b.net_minor,b.recorded_minor,'requested',clock_timestamp()) returning id into p;
 return p;
end $$;
revoke all on function private.commercial_test_simulation_request_payout(uuid,uuid) from public,anon,authenticated,service_role;

create function private.commercial_test_simulation_transition_payout(p_id uuid,p_next text,p_reference text default null)
returns boolean language plpgsql set search_path='' as $$
declare partner uuid; p private.commercial_test_payout_simulations%rowtype; b record;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'simulation_requires_read_committed' using errcode='40001'; end if;
 select affiliate_id into strict partner from private.commercial_test_payout_simulations where id=p_id;
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-simulation:'||partner::text,0));
 select * into strict p from private.commercial_test_payout_simulations where id=p_id for update;
 if p.status=p_next then
   if p.simulated_reference is distinct from p_reference then raise exception 'simulation_payout_reference_conflict'; end if;
   return false;
 end if;
 if p_next='reviewing' and p.status='requested' and p_reference is null then
   update private.commercial_test_payout_simulations set status='reviewing' where id=p_id;
 elsif p_next='rejected' and p.status in ('requested','reviewing') and p_reference is null then
   update private.commercial_test_payout_simulations set status='rejected',resolved_at=clock_timestamp() where id=p_id;
 elsif p_next='recorded_simulated' and p.status='reviewing' and p_reference is not null and p_reference ~ '^SIM-[A-Z0-9_-]{8,100}$' then
   select * into b from private.commercial_test_simulation_balance(partner);
   if b.review_required or (b.commission_count,b.refund_count,b.net_minor,b.recorded_minor,b.reserved_minor)
     is distinct from (p.commission_count,p.refund_count,p.net_at_request,p.already_recorded_minor,p.amount_minor) then
     raise exception 'simulation_payout_balance_changed';
   end if;
   update private.commercial_test_payout_simulations set status='recorded_simulated',resolved_at=clock_timestamp(),simulated_reference=p_reference where id=p_id;
 else raise exception 'simulation_payout_invalid_transition'; end if;
 return true;
end $$;
revoke all on function private.commercial_test_simulation_transition_payout(uuid,text,text) from public,anon,authenticated,service_role;
