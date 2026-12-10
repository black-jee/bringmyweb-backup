-- Finance V2 owner-reviewed commission cost basis. Test-only accounting;
-- not provider-verified cost evidence, a payable balance, or transfer authorization.
create table private.finance_v2_commission_cost_reviews(
 order_id uuid not null references private.finance_v2_first_acquisitions(order_id),
 revision integer not null check(revision>0),
 captured_minor integer not null check(captured_minor>0),
 sales_tax_minor integer not null check(sales_tax_minor>=0),
 gateway_cost_minor integer not null check(gateway_cost_minor>=0),
 rate_bps integer not null check(rate_bps between 1 and 5000),
 net_base_minor integer generated always as (captured_minor-sales_tax_minor-gateway_cost_minor) stored,
 commission_minor bigint generated always as (((captured_minor-sales_tax_minor-gateway_cost_minor)::bigint*rate_bps)/10000) stored,
 evidence_reference text not null check(length(evidence_reference) between 5 and 180),
 reason text not null check(length(reason) between 8 and 500),
 reviewed_by uuid not null,
 reviewed_at timestamptz not null default clock_timestamp(),
 primary key(order_id,revision),
 check(sales_tax_minor::bigint+gateway_cost_minor<=captured_minor)
);
alter table private.finance_v2_commission_cost_reviews enable row level security;
revoke all on private.finance_v2_commission_cost_reviews from public,anon,authenticated,service_role;
create trigger finance_v2_commission_cost_immutable before update or delete on private.finance_v2_commission_cost_reviews for each row execute function private.finance_v2_refund_immutable();

create function public.finance_v2_owner_review_commission_cost(p_order uuid,p_expected_revision integer,p_sales_tax integer,p_gateway_cost integer,p_reference text,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); a private.finance_v2_first_acquisitions%rowtype; r private.finance_v2_commission_cost_reviews%rowtype; last_revision integer;
begin
 if p_expected_revision is null or p_expected_revision<0 or p_sales_tax is null or p_sales_tax<0 or p_gateway_cost is null or p_gateway_cost<0 or p_reference is null or length(btrim(p_reference)) not between 5 and 180 or p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'finance_v2_cost_review_invalid' using errcode='22023';end if;
 select * into strict a from private.finance_v2_first_acquisitions where order_id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(a.account_id::text,0));
 if a.eligibility<>'referred' or a.rate_bps<=0 or not exists(select 1 from private.finance_v2_settlements where order_id=p_order) or private.finance_v2_account_payment_review(a.account_id) then raise exception 'finance_v2_commission_not_reviewable' using errcode='55000';end if;
 if p_sales_tax::bigint+p_gateway_cost>a.captured_minor then raise exception 'finance_v2_cost_exceeds_capture' using errcode='23514';end if;
 select coalesce(max(revision),0) into last_revision from private.finance_v2_commission_cost_reviews where order_id=p_order;
 if last_revision<>p_expected_revision then raise exception 'finance_v2_cost_revision_conflict' using errcode='40001';end if;
 insert into private.finance_v2_commission_cost_reviews(order_id,revision,captured_minor,sales_tax_minor,gateway_cost_minor,rate_bps,evidence_reference,reason,reviewed_by)
 values(p_order,last_revision+1,a.captured_minor,p_sales_tax,p_gateway_cost,a.rate_bps,btrim(p_reference),btrim(p_reason),actor) returning * into r;
 return jsonb_build_object('order_id',r.order_id,'revision',r.revision,'net_base_minor',r.net_base_minor,'commission_minor',r.commission_minor,'payable',false,'payment_mode','test');
end $$;
revoke all on function public.finance_v2_owner_review_commission_cost(uuid,integer,integer,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_review_commission_cost(uuid,integer,integer,integer,text,text) to authenticated;

create function public.finance_v2_owner_commission_review_queue(p_limit integer,p_offset integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); rows jsonb;
begin
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset<0 or p_offset>100000 then raise exception 'finance_v2_invalid_page' using errcode='22023';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.capture_at desc,q.order_id),'[]'::jsonb) into rows from (
 select a.order_id,a.affiliate_id,b.referral_code,a.captured_minor,a.rate_bps,a.capture_at,
 coalesce(c.revision,0) revision,c.sales_tax_minor,c.gateway_cost_minor,c.net_base_minor,c.commission_minor,
 case when private.finance_v2_account_payment_review(a.account_id) then 'financial_review'
 when s.order_id is null then 'fulfillment_pending' when a.rate_bps=0 then 'zero_rate'
 when c.order_id is null then 'cost_review_required' else 'owner_cost_reviewed' end status,
 false payable,'test'::text payment_mode
 from private.finance_v2_first_acquisitions a
 join private.bmw_affiliates b on b.id=a.affiliate_id
 left join private.finance_v2_settlements s on s.order_id=a.order_id
 left join lateral(select r.* from private.finance_v2_commission_cost_reviews r where r.order_id=a.order_id order by r.revision desc limit 1)c on true
 where a.eligibility='referred' order by a.capture_at desc,a.order_id limit p_limit offset p_offset
 ) q;
 return rows;
end $$;
revoke all on function public.finance_v2_owner_commission_review_queue(integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_commission_review_queue(integer,integer) to authenticated;
