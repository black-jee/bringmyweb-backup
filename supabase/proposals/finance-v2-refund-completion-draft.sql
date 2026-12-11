-- Phase 5A. Unified completion transaction, draft only; no public/service grants.
-- Requires intake, commission, access and execution drafts in that order.
-- Never submit provider money from SQL; completion requires verified ledger evidence.
begin;
create table private.finance_v2_refund_completions(
 request_id uuid primary key references private.finance_v2_refund_execution_intents(request_id),
 order_id uuid not null references private.finance_v2_orders(id),
 provider_refund text not null unique,
 refunded_minor integer not null check(refunded_minor>0),
 cumulative_minor bigint not null check(cumulative_minor>=refunded_minor),
 commission_revision integer,
 access_revision integer,
 actor uuid not null,
 completed_at timestamptz not null default clock_timestamp()
);
alter table private.finance_v2_refund_completions enable row level security;
revoke all on private.finance_v2_refund_completions from public,anon,authenticated,service_role;
create trigger finance_v2_refund_completion_immutable before update or delete on private.finance_v2_refund_completions for each row execute function private.finance_v2_refund_commission_immutable();

-- Full refunds automatically remove this order's paid interval and commission.
-- Partial refunds require a retained validity decision and verified retained costs.
-- Any downstream failure rolls back completion and leaves the request hold intact.
create function private.finance_v2_finalize_refund(p_request uuid,p_retained_end timestamptz,p_retained_tax integer,p_retained_gateway integer,p_reference text,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare actor uuid:=private.finance_v2_require_owner(); i private.finance_v2_refund_execution_intents%rowtype; o private.finance_v2_orders%rowtype; r private.finance_v2_refund_requests%rowtype; obs private.finance_v2_refund_execution_observations%rowtype; done private.finance_v2_refund_completions%rowtype; a private.finance_v2_first_acquisitions%rowtype; c private.finance_v2_commission_cost_reviews%rowtype; s private.finance_v2_settlements%rowtype; total bigint; cr integer; ar integer; res jsonb; why text:=btrim(coalesce(p_reason,'')); effective_end timestamptz;
begin
 if p_request is null or char_length(why) not between 8 and 1000 then raise exception 'refund_completion_invalid';end if;
 select * into strict i from private.finance_v2_refund_execution_intents where request_id=p_request;
 select * into strict o from private.finance_v2_orders where id=i.order_id and payment_mode='test' and currency='INR';
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into strict r from private.finance_v2_refund_requests where id=p_request and order_id=o.id and account_id=o.account_id for update;
 select * into done from private.finance_v2_refund_completions where request_id=p_request;
 if found then
  if r.status<>'processed' then raise exception 'refund_completion_state_conflict';end if;
  return jsonb_build_object('request_id',p_request,'status','processed','refunded_minor',done.refunded_minor,'duplicate',true);
 end if;
 if r.status<>'approved' then raise exception 'refund_completion_not_approved';end if;
 select * into strict obs from private.finance_v2_refund_execution_observations where request_id=p_request and state='processed';
 if not exists(select 1 from private.finance_v2_refunds f where f.order_id=o.id and f.refund_id=obs.provider_refund and f.provider_payment_id=i.provider_payment and f.amount_minor=i.amount_minor and f.currency='INR') then raise exception 'refund_completion_verified_record_required';end if;
 select coalesce(sum(amount_minor),0) into total from private.finance_v2_refunds where order_id=o.id;
 if total<>i.baseline_refunded_minor+i.amount_minor or total>i.captured_minor or i.captured_minor<>o.amount_minor then raise exception 'refund_completion_unmatched_inventory';end if;

 select * into a from private.finance_v2_first_acquisitions where order_id=o.id and account_id=o.account_id and eligibility='referred' and affiliate_id is not null;
 if found then
  select * into strict c from private.finance_v2_commission_cost_reviews where order_id=o.id order by revision desc limit 1;
  select coalesce(max(revision),0) into cr from private.finance_v2_refund_commission_adjustments where order_id=o.id;
  res:=private.finance_v2_reconcile_refund_commission(o.id,cr,c.revision,total,
   case when total=i.captured_minor then 0 else p_retained_tax end,
   case when total=i.captured_minor then 0 else p_retained_gateway end,
   case when total=i.captured_minor then 'verified-full:'||obs.provider_refund else p_reference end,why);
  cr:=(res->>'revision')::integer;
 end if;

 select * into s from private.finance_v2_settlements where order_id=o.id and account_id=o.account_id and project_id=o.project_id;
 if found then
  effective_end:=case when total=i.captured_minor then s.starts_at else p_retained_end end;
  select coalesce(max(revision),0) into ar from private.finance_v2_refund_access_adjustments where order_id=o.id;
  res:=private.finance_v2_decide_refund_access(o.id,ar,total,effective_end,why);
  ar:=(res->>'revision')::integer;
 elsif o.status='fulfilled' then raise exception 'refund_completion_settlement_required';
 end if;
 insert into private.finance_v2_refund_completions(request_id,order_id,provider_refund,refunded_minor,cumulative_minor,commission_revision,access_revision,actor)
 values(p_request,o.id,obs.provider_refund,i.amount_minor,total,cr,ar,actor);
 update private.finance_v2_refund_requests set status='processed' where id=p_request;
 return jsonb_build_object('request_id',p_request,'status','processed','refunded_minor',i.amount_minor,'duplicate',false);
end $f$;

-- Private owner/customer tracking projection. Ownership and active-account gate.
-- No raw provider credentials, notes from owner, or other accounts' data.
create function private.finance_v2_my_refund_requests(p_order uuid)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare actor uuid:=auth.uid(); result jsonb;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'refund_sign_in_required' using errcode='42501';end if;
 if not exists(select 1 from private.finance_v2_orders where id=p_order and account_id=actor and payment_mode='test') then raise exception 'refund_order_unavailable' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.requested_at desc,x.id),'[]'::jsonb) into result
 from (select r.id,r.reason,r.requested_at,r.standard_deadline,r.within_window,d.approved_minor,
 case when r.status='processed' then 'processed'
 when r.status='rejected' then 'rejected'
 when r.status='requested' then 'under_review'
 when exists(select 1 from private.finance_v2_refund_execution_observations z where z.request_id=r.id and z.state='processed') then 'reconciling'
 when exists(select 1 from private.finance_v2_refund_execution_observations z where z.request_id=r.id and z.state='failed') then 'review_required'
 when i.request_id is not null then 'processing'
 else 'approved' end status
 from private.finance_v2_refund_requests r
 left join private.finance_v2_refund_decisions d on d.request_id=r.id
 left join private.finance_v2_refund_execution_intents i on i.request_id=r.id
 where r.order_id=p_order and r.account_id=actor order by r.requested_at desc,r.id limit 100)x;
 return result;
end $f$;
revoke all on function private.finance_v2_finalize_refund(uuid,timestamptz,integer,integer,text,text),private.finance_v2_my_refund_requests(uuid) from public,anon,authenticated,service_role;
commit;
