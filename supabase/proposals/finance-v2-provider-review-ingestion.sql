-- Closed-lane durable provider review and exact processed-refund ingestion.
-- No refund issuance, payout, entitlement revocation or automatic review clearing.
do $$begin
 if exists(select 1 from private.finance_v2_checkout_release where enabled or provider_ready or fulfillment_ready or cutover_ready or pilot_account_id is not null) or exists(select 1 from private.finance_v2_orders) then raise exception 'finance_v2_install_requires_closed_empty_lane';end if;
 if md5(pg_get_functiondef('private.finance_v2_account_payment_review(uuid)'::regprocedure)) is distinct from 'b7e6428310ab6094cc73d0140d774033' then raise exception 'finance_v2_review_baseline_changed';end if;
end $$;
create table private.finance_v2_provider_review_observations(
 order_id uuid not null references private.finance_v2_captures(order_id),
 reason text not null check(reason in ('refund_reported','refund_status_unconfirmed','competing_attempt')),
 evidence_sha256 text not null check(evidence_sha256 ~ '^[a-f0-9]{64}$'),
 observed_at timestamptz not null default clock_timestamp(),
 primary key(order_id,reason,evidence_sha256)
);
alter table private.finance_v2_provider_review_observations enable row level security;
revoke all on private.finance_v2_provider_review_observations from public,anon,authenticated,service_role;
create trigger finance_v2_provider_review_immutable before update or delete on private.finance_v2_provider_review_observations for each row execute function private.finance_v2_refund_immutable();

create function public.finance_v2_record_provider_review(p_order uuid,p_payment text,p_reason text,p_hash text) returns boolean
language plpgsql security definer set search_path='' as $$
declare o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into strict c from private.finance_v2_captures where order_id=p_order for update;
 if c.provider_payment_id is distinct from p_payment then raise exception 'finance_v2_review_capture_mismatch' using errcode='23514';end if;
 insert into private.finance_v2_provider_review_observations(order_id,reason,evidence_sha256) values(p_order,p_reason,p_hash) on conflict do nothing;
 return true;
end $$;
revoke all on function public.finance_v2_record_provider_review(uuid,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_record_provider_review(uuid,text,text,text) to service_role;

create function public.finance_v2_ingest_processed_refund(p_order uuid,p_refund text,p_payment text,p_provider_order text,p_amount integer,p_capture_amount integer,p_currency text,p_created timestamptz,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into strict c from private.finance_v2_captures where order_id=p_order for update;
 if (c.provider_payment_id,c.provider_order_id,c.amount_minor,c.currency) is distinct from (p_payment,p_provider_order,p_capture_amount,p_currency) then raise exception 'finance_v2_refund_capture_mismatch' using errcode='23514';end if;
 return private.finance_v2_record_processed_refund(p_order,p_refund,p_payment,p_amount,p_currency,p_created,p_hash)||jsonb_build_object('order_id',p_order);
end $$;
revoke all on function public.finance_v2_ingest_processed_refund(uuid,text,text,text,integer,integer,text,timestamptz,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_ingest_processed_refund(uuid,text,text,text,integer,integer,text,timestamptz,text) to service_role;

create or replace function private.finance_v2_account_payment_review(p_account uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from private.finance_v2_orders o join private.finance_v2_payment_review r on r.order_id=o.id where o.account_id=p_account and r.review_required)
 or exists(select 1 from private.finance_v2_orders o join private.finance_v2_provider_review_observations r on r.order_id=o.id where o.account_id=p_account)
$$;
