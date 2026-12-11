-- Phase 4A: immutable refund submission intent. Testing001 draft; no public grants.
-- No actual provider request, no installation until unified workflow accepted.
begin;
create table private.finance_v2_refund_execution_intents(
 request_id uuid primary key references private.finance_v2_refund_requests(id),
 order_id uuid not null references private.finance_v2_orders(id),
 provider_order text not null check(provider_order~'^order_[A-Za-z0-9_-]{1,120}$'),
 provider_payment text not null check(provider_payment~'^pay_[A-Za-z0-9_-]{1,120}$'),
 amount_minor integer not null check(amount_minor>=100),
 captured_minor integer not null check(captured_minor>=amount_minor),
 baseline_refunded_minor bigint not null check(baseline_refunded_minor>=0 and baseline_refunded_minor+amount_minor<=captured_minor),
 receipt text not null unique check(receipt~'^fvr_[a-f0-9]{32}$'),
 created_at timestamptz not null default clock_timestamp(),
 actor uuid not null
);
create table private.finance_v2_refund_execution_observations(
 request_id uuid not null references private.finance_v2_refund_execution_intents(request_id),
 provider_refund text not null check(provider_refund~'^rfnd_[A-Za-z0-9_-]{1,120}$'),
 state text not null check(state in ('pending','failed','processed')),
 evidence_sha256 text not null check(evidence_sha256~'^[a-f0-9]{64}$'),
 observed_at timestamptz not null default clock_timestamp(),
 primary key(request_id,state),
 unique(provider_refund,state)
);
alter table private.finance_v2_refund_execution_intents enable row level security;
alter table private.finance_v2_refund_execution_observations enable row level security;
revoke all on private.finance_v2_refund_execution_intents,private.finance_v2_refund_execution_observations from public,anon,authenticated,service_role;
create trigger finance_v2_refund_intent_immutable before update or delete on private.finance_v2_refund_execution_intents for each row execute function private.finance_v2_refund_commission_immutable();
create trigger finance_v2_refund_observation_immutable before update or delete on private.finance_v2_refund_execution_observations for each row execute function private.finance_v2_refund_commission_immutable();

create function private.finance_v2_prepare_refund_execution(p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare actor uuid:=private.finance_v2_require_owner(); r private.finance_v2_refund_requests%rowtype; d private.finance_v2_refund_decisions%rowtype; o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; i private.finance_v2_refund_execution_intents%rowtype; total bigint;
begin
 select * into strict r from private.finance_v2_refund_requests where id=p_request;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 select * into strict o from private.finance_v2_orders where id=r.order_id and account_id=r.account_id and currency='INR' and payment_mode='test';
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into strict r from private.finance_v2_refund_requests where id=p_request for update;
 select * into strict d from private.finance_v2_refund_decisions where request_id=r.id and decision='approved';
 if r.status<>'approved' then raise exception 'refund_execution_not_approved';end if;
 select * into strict c from private.finance_v2_captures where order_id=o.id for update;
 if c.currency is distinct from o.currency or c.amount_minor is distinct from o.amount_minor or c.amount_minor is distinct from r.captured_minor then raise exception 'refund_execution_capture_changed';end if;
 select * into i from private.finance_v2_refund_execution_intents where request_id=r.id;
 if found then return to_jsonb(i)-'actor'-'created_at';end if;
 select coalesce(sum(amount_minor),0) into total from private.finance_v2_refunds where order_id=o.id;
 if d.approved_minor<100 or d.approved_minor>c.amount_minor-total then raise exception 'refund_execution_amount_invalid';end if;
 if exists(select 1 from private.finance_v2_refund_execution_intents x join private.finance_v2_refund_requests z on z.id=x.request_id where x.order_id=o.id and z.status<>'processed') then raise exception 'refund_execution_prior_intent_review';end if;
 insert into private.finance_v2_refund_execution_intents(request_id,order_id,provider_order,provider_payment,amount_minor,captured_minor,baseline_refunded_minor,receipt,actor)
 values(r.id,o.id,c.provider_order_id,c.provider_payment_id,d.approved_minor,c.amount_minor,total,'fvr_'||replace(r.id::text,'-',''),actor) returning * into i;
 return to_jsonb(i)-'actor'-'created_at';
end $f$;

-- Service role only, still deliberately ungranted. A processed observation
-- requires the exact verified refund row already in the authoritative ledger.
create function private.finance_v2_observe_refund_execution(p_request uuid,p_refund text,p_state text,p_hash text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare i private.finance_v2_refund_execution_intents%rowtype; o private.finance_v2_orders%rowtype; x private.finance_v2_refund_execution_observations%rowtype;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'refund_execution_service_required' using errcode='42501';end if;
 if p_state is null or p_state not in ('pending','failed','processed') or p_refund is null or p_refund!~'^rfnd_[A-Za-z0-9_-]{1,120}$' or p_hash is null or p_hash!~'^[a-f0-9]{64}$' then raise exception 'refund_execution_observation_invalid';end if;
 select * into strict i from private.finance_v2_refund_execution_intents where request_id=p_request;
 select * into strict o from private.finance_v2_orders where id=i.order_id and payment_mode='test';
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 if exists(select 1 from private.finance_v2_refund_execution_observations a where a.request_id=p_request and a.provider_refund<>p_refund)
 or exists(select 1 from private.finance_v2_refund_execution_observations a where a.provider_refund=p_refund and a.request_id<>p_request) then raise exception 'refund_execution_identity_conflict';end if;
 if p_state='processed' and not exists(select 1 from private.finance_v2_refunds f where f.order_id=i.order_id and f.refund_id=p_refund and f.provider_payment_id=i.provider_payment and f.amount_minor=i.amount_minor and f.currency='INR') then raise exception 'refund_execution_verified_record_required';end if;
 select * into x from private.finance_v2_refund_execution_observations where request_id=p_request and state=p_state;
 if found then
 if x.evidence_sha256<>p_hash then raise exception 'refund_execution_evidence_conflict';end if;
 return jsonb_build_object('recorded',true,'duplicate',true,'state',p_state);
 end if;
 if exists(select 1 from private.finance_v2_refund_execution_observations a where a.request_id=p_request and a.state in ('processed','failed')) then raise exception 'refund_execution_terminal_review';end if;
 insert into private.finance_v2_refund_execution_observations(request_id,provider_refund,state,evidence_sha256) values(p_request,p_refund,p_state,p_hash);
 return jsonb_build_object('recorded',true,'duplicate',false,'state',p_state);
end $f$;
revoke all on function private.finance_v2_prepare_refund_execution(uuid),private.finance_v2_observe_refund_execution(uuid,text,text,text) from public,anon,authenticated,service_role;

-- One durable submission permit per request. Ambiguous results must go through
-- read-only provider reconciliation, never a second POST.
create table private.finance_v2_refund_submission_permits(
 request_id uuid primary key references private.finance_v2_refund_execution_intents(request_id),
 permit_id uuid not null unique default gen_random_uuid(),
 claimed_at timestamptz not null default clock_timestamp(),
 actor uuid not null
);
alter table private.finance_v2_refund_submission_permits enable row level security;
revoke all on private.finance_v2_refund_submission_permits from public,anon,authenticated,service_role;
create trigger finance_v2_refund_permit_immutable before update or delete on private.finance_v2_refund_submission_permits for each row execute function private.finance_v2_refund_commission_immutable();
create function private.finance_v2_claim_refund_submission(p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare v_actor uuid:=private.finance_v2_require_owner(); v_intent jsonb; v_permit private.finance_v2_refund_submission_permits%rowtype;
begin
 v_intent:=private.finance_v2_prepare_refund_execution(p_request);
 if exists(select 1 from private.finance_v2_refund_execution_observations where request_id=p_request) then return jsonb_build_object('claimed',false);end if;
 insert into private.finance_v2_refund_submission_permits(request_id,actor) values(p_request,v_actor)
 on conflict(request_id) do nothing returning * into v_permit;
 if not found then return jsonb_build_object('claimed',false);end if;
 return jsonb_build_object('claimed',true,'permit_id',v_permit.permit_id,'request_id',p_request,'intent',v_intent);
end $f$;
revoke all on function private.finance_v2_claim_refund_submission(uuid) from public,anon,authenticated,service_role;

commit;
