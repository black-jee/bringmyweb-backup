-- Route the existing signed Test Mode webhook to the correct ledger.
-- Preserve pre-capture evidence and hold; never enable webhook ingestion here.
do $$begin
 if md5(pg_get_functiondef('public.commercial_test_ingest_verified_dispute(text,text,text,text,text,integer,integer,integer,text,text,text,timestamptz,text)'::regprocedure)) is distinct from 'aa6ac6c685691b1b0fa3921bc5a2f355' then raise exception 'finance_v2_dispute_router_baseline_changed';end if;
 if md5(pg_get_functiondef('private.finance_v2_account_payment_review(uuid)'::regprocedure)) is distinct from 'ccbf2511631b9f88e4ce05f24c8be4f7' then raise exception 'finance_v2_dispute_hold_baseline_changed';end if;
end $$;
create table private.finance_v2_pending_disputes(
 event_id text primary key check(length(event_id) between 1 and 200),
 order_id uuid not null references private.finance_v2_orders(id),
 dispute_id text not null check(dispute_id ~ '^disp_[A-Za-z0-9_-]{1,120}$'),
 provider_order_id text not null check(provider_order_id ~ '^order_[A-Za-z0-9_-]{1,120}$'),
 provider_payment_id text not null check(provider_payment_id ~ '^pay_[A-Za-z0-9_-]{1,120}$'),
 captured_minor integer not null check(captured_minor>0),
 disputed_minor integer not null check(disputed_minor between 1 and captured_minor),
 deducted_minor integer not null check(deducted_minor between 0 and captured_minor),
 currency text not null check(currency='INR'),
 event_kind text not null, provider_status text not null,
 provider_event_at timestamptz not null check(isfinite(provider_event_at)),
 payload_sha256 text not null check(payload_sha256 ~ '^[a-f0-9]{64}$'),
 recorded_at timestamptz not null default clock_timestamp(),
 check((event_kind in ('created','action_required') and provider_status='open') or (event_kind='under_review' and provider_status='under_review') or (event_kind='won' and provider_status='won') or (event_kind='lost' and provider_status='lost') or (event_kind='closed' and provider_status='closed'))
);
create index finance_v2_pending_disputes_order on private.finance_v2_pending_disputes(order_id);
create index finance_v2_pending_disputes_identity on private.finance_v2_pending_disputes(dispute_id);
alter table private.finance_v2_pending_disputes enable row level security;
revoke all on private.finance_v2_pending_disputes from public,anon,authenticated,service_role;
create trigger finance_v2_pending_disputes_immutable before update or delete on private.finance_v2_pending_disputes for each row execute function private.finance_v2_refund_immutable();

create or replace function public.commercial_test_ingest_verified_dispute(p_mode text,p_event text,p_dispute text,p_payment text,p_order text,p_capture integer,p_amount integer,p_deducted integer,p_currency text,p_kind text,p_status text,p_event_at timestamptz,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; pending private.finance_v2_pending_disputes%rowtype; result jsonb; dupe boolean:=false;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 if p_mode is distinct from 'test' then raise exception 'dispute_test_mode_required';end if;
 if p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_event is distinct from 'sha256:'||p_hash then raise exception 'dispute_signed_digest_required';end if;
 perform 1 from private.commercial_test_dispute_ingestion_release where singleton and enabled for share;
 if not found then raise exception 'dispute_ingestion_disabled';end if;
 select z.* into o from private.finance_v2_orders z join private.finance_v2_provider_orders v on v.order_id=z.id where v.provider_order_id=p_order;
 if not found then
  if exists(select 1 from private.finance_v2_captures where provider_payment_id=p_payment) or exists(select 1 from private.finance_v2_pending_disputes where provider_payment_id=p_payment or dispute_id=p_dispute or event_id=p_event) or exists(select 1 from private.finance_v2_dispute_events where dispute_id=p_dispute or event_id=p_event) then raise exception 'finance_v2_dispute_identity_conflict' using errcode='23505';end if;
  return private.commercial_test_record_dispute_event(p_mode,p_event,p_dispute,p_payment,p_order,p_capture,p_amount,p_deducted,p_currency,p_kind,p_status,p_event_at,p_hash);
 end if;
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 if o.payment_mode<>'test' or o.amount_minor is distinct from p_capture or o.currency is distinct from p_currency or p_event_at is null or p_event_at>clock_timestamp() then raise exception 'finance_v2_dispute_capture_mismatch' using errcode='23514';end if;
 perform pg_advisory_xact_lock(hashtextextended('finance_v2_dispute:'||p_dispute,0));
 if exists(select 1 from private.site_test_payment_orders l where l.provider_order_id=p_order or l.provider_payment_id=p_payment) or exists(select 1 from private.site_test_payment_upgrade_orders l where l.provider_order_id=p_order or l.provider_payment_id=p_payment) or exists(select 1 from private.site_publishing_orders l where l.provider_order_id=p_order or l.provider_payment_id=p_payment) or exists(select 1 from private.commercial_test_dispute_events l where l.event_id=p_event or l.dispute_id=p_dispute) then raise exception 'finance_v2_dispute_legacy_collision' using errcode='23505';end if;
 if exists(select 1 from private.finance_v2_pending_disputes x where x.dispute_id=p_dispute and (x.order_id,x.provider_payment_id) is distinct from (o.id,p_payment)) or exists(select 1 from private.finance_v2_dispute_events x where x.dispute_id=p_dispute and (x.order_id,x.provider_payment_id) is distinct from (o.id,p_payment)) then raise exception 'finance_v2_dispute_identity_conflict' using errcode='23505';end if;
 select * into c from private.finance_v2_captures where order_id=o.id;
 if found and (c.provider_payment_id,c.provider_order_id,c.amount_minor,c.currency) is distinct from (p_payment,p_order,p_capture,p_currency) then raise exception 'finance_v2_dispute_capture_mismatch' using errcode='23514';end if;
 select * into pending from private.finance_v2_pending_disputes where event_id=p_event;
 if found then
  if (pending.order_id,pending.dispute_id,pending.provider_order_id,pending.provider_payment_id,pending.captured_minor,pending.disputed_minor,pending.deducted_minor,pending.currency,pending.event_kind,pending.provider_status,pending.provider_event_at,pending.payload_sha256) is distinct from (o.id,p_dispute,p_order,p_payment,p_capture,p_amount,p_deducted,p_currency,p_kind,p_status,p_event_at,p_hash) then raise exception 'finance_v2_dispute_event_conflict' using errcode='23505';end if;
  dupe:=true;
 elsif c.order_id is null then
  insert into private.finance_v2_pending_disputes(event_id,order_id,dispute_id,provider_order_id,provider_payment_id,captured_minor,disputed_minor,deducted_minor,currency,event_kind,provider_status,provider_event_at,payload_sha256) values(p_event,o.id,p_dispute,p_order,p_payment,p_capture,p_amount,p_deducted,p_currency,p_kind,p_status,p_event_at,p_hash);
 end if;
 if c.order_id is null then return jsonb_build_object('recorded',true,'duplicate',dupe,'financial_hold_required',true,'capture_pending',true);end if;
 result:=private.finance_v2_record_dispute(o.id,p_event,p_dispute,p_payment,p_amount,p_deducted,p_currency,p_kind,p_status,p_event_at,p_hash);
 return result||jsonb_build_object('financial_hold_required',true,'capture_pending',false);
end $$;

create or replace function private.finance_v2_account_payment_review(p_account uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from private.finance_v2_orders o join private.finance_v2_payment_review r on r.order_id=o.id where o.account_id=p_account and r.review_required)
 or exists(select 1 from private.finance_v2_orders o join private.finance_v2_provider_review_observations r on r.order_id=o.id where o.account_id=p_account)
 or exists(select 1 from private.finance_v2_orders o join private.finance_v2_pending_disputes r on r.order_id=o.id where o.account_id=p_account)
$$;
