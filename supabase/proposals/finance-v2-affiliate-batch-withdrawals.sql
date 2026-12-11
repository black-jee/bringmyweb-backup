-- Testing001 ONLY. Batch test withdrawals supersede per-order owner payout entry points.
-- No real transfers, no changes to earlier ledgers. Install only when there are no V2 payout approvals/receipts.
begin;
lock table private.finance_v2_test_payout_approvals,private.finance_v2_test_payout_receipts in access exclusive mode;
do $gate$ begin
 if exists(select 1 from private.finance_v2_test_payout_approvals)
 or exists(select 1 from private.finance_v2_test_payout_receipts)
 or exists(select 1 from private.bmw_affiliate_program_settings where singleton and withdrawals_enabled)
 or to_regprocedure('private.finance_v2_commission_hold_until(uuid)') is null then
  raise exception 'finance_v2_batch_cutover_not_ready';
 end if;
end $gate$;
do $guard$ begin
 if md5(pg_get_functiondef('public.finance_v2_my_affiliate_earnings()'::regprocedure)) is distinct from 'fa1a7956104aa4daf445992cbf2b8345' or md5(pg_get_functiondef('public.bmw_test_affiliate_submit_upi(text)'::regprocedure)) is distinct from '50b9a81bb7d32cd8fcea536485bb34ad' then raise exception 'affiliate_batch_read_model_baseline_changed';end if;
end $guard$;
do $baseline$ begin
 if md5(pg_get_functiondef('public.bmw_test_affiliate_request()'::regprocedure)) is distinct from '392de8304579023058f4deed60ca79d5' then raise exception 'finance_v2_batch_baseline_changed:bmw_test_affiliate_request()';end if;
 if md5(pg_get_functiondef('public.finance_v2_owner_approve_test_payout(uuid,integer,bigint)'::regprocedure)) is distinct from '9d1d0e504fdd35ebf25284f150f9a79c' then raise exception 'finance_v2_batch_baseline_changed:finance_v2_owner_approve_test_payout(uuid,integer,bigint)';end if;
 if md5(pg_get_functiondef('public.finance_v2_owner_cancel_test_payout(uuid,integer,text)'::regprocedure)) is distinct from '24bf373885140dab4196f47dabf23700' then raise exception 'finance_v2_batch_baseline_changed:finance_v2_owner_cancel_test_payout(uuid,integer,text)';end if;
 if md5(pg_get_functiondef('public.finance_v2_owner_record_test_payout(uuid,integer,bigint,text)'::regprocedure)) is distinct from '7dfd95546562312bba802fcc5cef6049' then raise exception 'finance_v2_batch_baseline_changed:finance_v2_owner_record_test_payout(uuid,integer,bigint,text)';end if;
 if md5(pg_get_functiondef('public.finance_v2_owner_record_test_payout(uuid,bigint,text)'::regprocedure)) is distinct from '261ac11608c382c97b295baee52b9e53' then raise exception 'finance_v2_batch_baseline_changed:finance_v2_owner_record_test_payout(uuid,bigint,text)';end if;
end $baseline$;
create table private.finance_v2_withdrawal_requests(
 id uuid primary key default gen_random_uuid(),
 affiliate_id uuid not null references private.bmw_affiliates(id),
 amount_minor bigint not null check(amount_minor>=50000),
 destination text not null check(destination ~ '^[a-z0-9._-]{2,80}@test$'),
 status text not null default 'requested' check(status in ('requested','approved','recorded','rejected')),
 requested_at timestamptz not null default now(),
 approved_at timestamptz,reviewed_by uuid,closed_at timestamptz,
 reference text unique check(reference is null or reference ~ '^SIM-[A-Z0-9-]{8,80}$'),
 reason text,
 check((status='recorded')=(reference is not null)),
 check((status in ('recorded','rejected'))=(closed_at is not null))
);
create unique index finance_v2_one_open_withdrawal on private.finance_v2_withdrawal_requests(affiliate_id) where status in ('requested','approved');
create table private.finance_v2_withdrawal_items(
 request_id uuid not null references private.finance_v2_withdrawal_requests(id),
 order_id uuid not null references private.finance_v2_first_acquisitions(order_id),
 cost_revision integer not null,
 amount_minor bigint not null check(amount_minor>0),
 approval_revision integer,
 released_at timestamptz,
 primary key(request_id,order_id),
 foreign key(order_id,cost_revision) references private.finance_v2_commission_cost_reviews(order_id,revision)
);
create unique index finance_v2_one_reserved_or_recorded_item on private.finance_v2_withdrawal_items(order_id) where released_at is null;
alter table private.finance_v2_withdrawal_requests enable row level security;
alter table private.finance_v2_withdrawal_items enable row level security;
revoke all on private.finance_v2_withdrawal_requests,private.finance_v2_withdrawal_items from public,anon,authenticated,service_role;

-- Exact eligible rows; the same definition drives balance and request creation.
create function private.finance_v2_withdrawable_test_items(p_affiliate uuid)
returns table(order_id uuid,account_id uuid,cost_revision integer,amount_minor bigint)
language sql stable set search_path='' as $items$
 select a.order_id,a.account_id,c.revision,c.commission_minor
 from private.finance_v2_first_acquisitions a
 join lateral(select cr.revision,cr.commission_minor from private.finance_v2_commission_cost_reviews cr where cr.order_id=a.order_id order by revision desc limit 1)c on true
 where a.affiliate_id=p_affiliate and a.eligibility='referred' and a.rate_bps>0 and c.commission_minor>0
 and coalesce(private.finance_v2_commission_hold_until(a.order_id)<=statement_timestamp(),false)
 and not private.finance_v2_account_payment_review(a.account_id)
 and not exists(select 1 from private.finance_v2_test_payout_receipts r where r.order_id=a.order_id)
 and not exists(select 1 from private.finance_v2_withdrawal_items i where i.order_id=a.order_id and i.released_at is null)
 and not exists(select 1 from private.finance_v2_test_payout_approvals v where v.order_id=a.order_id
   and not exists(select 1 from private.finance_v2_test_payout_cancellations z where z.order_id=v.order_id and z.approval_revision=v.approval_revision))
$items$;
revoke all on function private.finance_v2_withdrawable_test_items(uuid) from public,anon,authenticated,service_role;

create function public.finance_v2_my_affiliate_overview()
returns jsonb language plpgsql security definer set search_path='' as $overview$
declare a uuid:=private.bmw_test_affiliate_my_active(); result jsonb;
begin
 select jsonb_build_object(
  'mode','test','payable',false,'minimum_minor',50000,
  'referrals',(select count(*) from private.bmw_affiliate_attributions t where t.affiliate_id=a),
  'paid_referrals',(select count(*) from private.finance_v2_first_acquisitions f where f.affiliate_id=a and f.eligibility='referred' and f.rate_bps>0),
  'eligible_minor',(select coalesce(sum(x.amount_minor),0) from private.finance_v2_withdrawable_test_items(a)x),
  'pending_minor',(select coalesce(sum(c.commission_minor),0) from private.finance_v2_first_acquisitions f
    join lateral(select cr.commission_minor from private.finance_v2_commission_cost_reviews cr where cr.order_id=f.order_id order by revision desc limit 1)c on true
    where f.affiliate_id=a and f.eligibility='referred' and f.rate_bps>0
    and not exists(select 1 from private.finance_v2_test_payout_receipts r where r.order_id=f.order_id)
    and not exists(select 1 from private.finance_v2_withdrawal_items i where i.order_id=f.order_id and i.released_at is null)
    and not exists(select 1 from private.finance_v2_withdrawable_test_items(a) x where x.order_id=f.order_id)),
  'uncalculated_count',(select count(*) from private.finance_v2_first_acquisitions f where f.affiliate_id=a and f.eligibility='referred' and f.rate_bps>0 and not exists(select 1 from private.finance_v2_commission_cost_reviews c where c.order_id=f.order_id)),
  'reserved_minor',(select coalesce(sum(amount_minor),0) from private.finance_v2_withdrawal_requests where affiliate_id=a and status in ('requested','approved')),
  'recorded_minor',(select coalesce(sum(amount_minor),0) from private.finance_v2_withdrawal_requests where affiliate_id=a and status='recorded'),
  'standard_rate_min',(select min(r.affiliate_bps) from private.finance_v2_plans p cross join lateral(select * from private.finance_v2_plan_revisions where plan_id=p.id order by revision desc limit 1)r where r.enabled),
  'standard_rate_max',(select max(r.affiliate_bps) from private.finance_v2_plans p cross join lateral(select * from private.finance_v2_plan_revisions where plan_id=p.id order by revision desc limit 1)r where r.enabled),
  'personal_rate',(select case when r.enabled and r.expires_at>statement_timestamp() then jsonb_build_object('rate_bps',r.rate_bps,'expires_at',r.expires_at) end from private.finance_v2_affiliate_rate_revisions r where r.affiliate_id=a order by r.revision desc limit 1),
  'destination',(select jsonb_build_object('vpa',vpa,'status',status) from private.bmw_test_affiliate_destinations where affiliate_id=a),
  'requests',(select coalesce(jsonb_agg(to_jsonb(x) order by requested_at desc,id),'[]'::jsonb) from
    (select id,amount_minor,status,requested_at,approved_at,closed_at,reference from private.finance_v2_withdrawal_requests where affiliate_id=a order by requested_at desc,id limit 100)x),
  'open_request',(select jsonb_build_object('id',id,'amount_minor',amount_minor,'status',status) from private.finance_v2_withdrawal_requests where affiliate_id=a and status in ('requested','approved'))
 ) into result;
 return result;
end $overview$;

create function public.finance_v2_request_test_withdrawal(p_expected_minor bigint)
returns jsonb language plpgsql security definer set search_path='' as $request$
declare a uuid:=private.bmw_test_affiliate_my_active(); d text; r private.finance_v2_withdrawal_requests%rowtype; n bigint; cnt bigint; customer uuid; candidate_orders uuid[]; confirmed_orders uuid[];
begin
 if p_expected_minor is null or p_expected_minor<50000 then raise exception 'finance_v2_withdrawal_minimum_500' using errcode='23514';end if;
 select * into r from private.finance_v2_withdrawal_requests where affiliate_id=a and status in ('requested','approved') for update;
 if found then
  if r.amount_minor is distinct from p_expected_minor then raise exception 'finance_v2_open_withdrawal' using errcode='40001';end if;
  return jsonb_build_object('id',r.id,'amount_minor',r.amount_minor,'status',r.status,'simulation',true,'payable',false);
 end if;
 if exists(select 1 from private.bmw_test_affiliate_payouts where affiliate_id=a and status in ('requested','reviewing')) then raise exception 'open_earlier_test_withdrawal';end if;
 select vpa into d from private.bmw_test_affiliate_destinations where affiliate_id=a and status='approved' and vpa ~ '^[a-z0-9._-]{2,80}@test$' for share;
 if not found then raise exception 'finance_v2_test_destination_required' using errcode='55000';end if;
 -- Locks use the same account key as capture, review and per-order payout functions.
 select array_agg(x.order_id order by x.order_id),count(*) into candidate_orders,cnt from private.finance_v2_withdrawable_test_items(a)x;
 if cnt not between 1 and 1000 then raise exception 'finance_v2_withdrawal_balance_changed' using errcode='40001';end if;
 for customer in select x.account_id from private.finance_v2_first_acquisitions x where x.order_id=any(candidate_orders) order by x.account_id loop
  perform pg_advisory_xact_lock(hashtextextended(customer::text,0));
 end loop;
 select coalesce(sum(x.amount_minor),0),count(*),array_agg(x.order_id order by x.order_id) into n,cnt,confirmed_orders from private.finance_v2_withdrawable_test_items(a)x;
 if candidate_orders is distinct from confirmed_orders or n is distinct from p_expected_minor or n<50000 or cnt not between 1 and 1000 then raise exception 'finance_v2_withdrawal_balance_changed' using errcode='40001';end if;
 insert into private.finance_v2_withdrawal_requests(affiliate_id,amount_minor,destination) values(a,n,d) returning * into r;
 insert into private.finance_v2_withdrawal_items(request_id,order_id,cost_revision,amount_minor)
 select r.id,x.order_id,x.cost_revision,x.amount_minor from private.finance_v2_withdrawable_test_items(a)x where x.order_id=any(candidate_orders);
 if (select sum(i.amount_minor) from private.finance_v2_withdrawal_items i where i.request_id=r.id) is distinct from n then raise exception 'finance_v2_withdrawal_balance_changed' using errcode='40001';end if;
 return jsonb_build_object('id',r.id,'amount_minor',r.amount_minor,'status',r.status,'simulation',true,'payable',false);
end $request$;

create function public.finance_v2_owner_test_withdrawal_queue(p_limit integer,p_offset integer)
returns jsonb language plpgsql security definer set search_path='' as $queue$
declare actor uuid:=private.finance_v2_require_owner(); result jsonb;
begin
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'finance_v2_invalid_page';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by requested_at desc,id),'[]'::jsonb) into result from (
 select r.id,r.affiliate_id,b.referral_code,r.amount_minor,r.destination,r.status,r.requested_at,r.approved_at,r.closed_at,r.reference,
 (select count(*) from private.finance_v2_withdrawal_items i where i.request_id=r.id) item_count,
 exists(select 1 from private.finance_v2_withdrawal_items i join private.finance_v2_first_acquisitions a on a.order_id=i.order_id
 where i.request_id=r.id and (private.finance_v2_account_payment_review(a.account_id) or i.cost_revision is distinct from (select max(c.revision) from private.finance_v2_commission_cost_reviews c where c.order_id=i.order_id))) or (r.status in ('requested','approved') and (b.status<>'active' or not exists(select 1 from private.bmw_test_affiliate_destinations d where d.affiliate_id=r.affiliate_id and d.status='approved' and d.vpa=r.destination))) as needs_review,
 true simulation,false payable
 from private.finance_v2_withdrawal_requests r join private.bmw_affiliates b on b.id=r.affiliate_id
 order by r.requested_at desc,r.id limit p_limit offset p_offset
 ) x;
 return result;
end $queue$;

create function public.finance_v2_owner_review_test_withdrawal(p_request uuid,p_expected_status text,p_expected_minor bigint,p_action text,p_reference text,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $decision$
declare actor uuid:=private.finance_v2_require_owner(); a uuid; r private.finance_v2_withdrawal_requests%rowtype; i private.finance_v2_withdrawal_items%rowtype; customer uuid; proof jsonb; ref text;
begin
 if p_action is null or p_action not in ('approve','record','reject') then raise exception 'finance_v2_invalid_withdrawal_action';end if;
 select affiliate_id into strict a from private.finance_v2_withdrawal_requests where id=p_request;
 perform pg_advisory_xact_lock(hashtextextended('bmw-affiliate:'||a::text,0));
 select * into strict r from private.finance_v2_withdrawal_requests where id=p_request for update;
 if r.amount_minor is distinct from p_expected_minor then raise exception 'finance_v2_withdrawal_amount_changed' using errcode='40001';end if;
 if r.status='recorded' and p_action='record' and r.reference=p_reference then
  return jsonb_build_object('id',r.id,'status',r.status,'amount_minor',r.amount_minor,'simulation',true,'payable',false);
 end if;
 if r.status is distinct from p_expected_status or r.status not in ('requested','approved') then raise exception 'finance_v2_withdrawal_status_changed' using errcode='40001';end if;
 if p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'finance_v2_withdrawal_reason_required';end if;
 if (select sum(amount_minor) from private.finance_v2_withdrawal_items where request_id=r.id and released_at is null) is distinct from r.amount_minor then raise exception 'finance_v2_withdrawal_items_changed';end if;
 for customer in select f.account_id from private.finance_v2_withdrawal_items x join private.finance_v2_first_acquisitions f on f.order_id=x.order_id where x.request_id=r.id order by f.account_id loop
  perform pg_advisory_xact_lock(hashtextextended(customer::text,0));
 end loop;
 if p_action in ('approve','record') then
  if not exists(select 1 from private.bmw_test_affiliate_destinations d where d.affiliate_id=a and d.status='approved' and d.vpa=r.destination) then raise exception 'finance_v2_test_destination_changed';end if;
  if exists(select 1 from private.finance_v2_withdrawal_items x join private.finance_v2_first_acquisitions f on f.order_id=x.order_id where x.request_id=r.id and (f.affiliate_id is distinct from a or private.finance_v2_account_payment_review(f.account_id) or not coalesce(private.finance_v2_commission_hold_until(f.order_id)<=clock_timestamp(),false) or x.cost_revision is distinct from (select max(c.revision) from private.finance_v2_commission_cost_reviews c where c.order_id=x.order_id))) then raise exception 'finance_v2_withdrawal_review_required';end if;
 end if;
 if p_action='approve' and r.status='requested' then
  for i in select * from private.finance_v2_withdrawal_items where request_id=r.id order by order_id loop
   proof:=public.finance_v2_owner_approve_test_payout(i.order_id,i.cost_revision,i.amount_minor);
   if proof->>'order_id' is distinct from i.order_id::text or (proof->>'amount_minor')::bigint is distinct from i.amount_minor or (proof->>'simulation')::boolean is distinct from true or (proof->>'payable')::boolean is distinct from false or (proof->>'approval_revision')::integer is null then raise exception 'finance_v2_withdrawal_approval_not_confirmed';end if;
   update private.finance_v2_withdrawal_items set approval_revision=(proof->>'approval_revision')::integer where request_id=r.id and order_id=i.order_id;
  end loop;
  update private.finance_v2_withdrawal_requests set status='approved',approved_at=clock_timestamp(),reviewed_by=actor,reason=btrim(p_reason) where id=r.id returning * into r;
 elsif p_action='record' and r.status='approved' then
  if p_reference is null or p_reference !~ '^SIM-[A-Z0-9-]{8,80}$' or p_reference like 'SIM-BATCH-%' then raise exception 'finance_v2_simulation_reference_required';end if;
  if exists(select 1 from private.bmw_test_affiliate_payouts where reference=p_reference) or exists(select 1 from private.bmw_affiliate_payouts where bank_reference=p_reference) or exists(select 1 from private.finance_v2_test_payout_receipts where reference=p_reference) then raise exception 'finance_v2_reference_collision';end if;
  for i in select * from private.finance_v2_withdrawal_items where request_id=r.id order by order_id loop
   if i.approval_revision is null or i.approval_revision is distinct from (select max(v.approval_revision) from private.finance_v2_test_payout_approvals v where v.order_id=i.order_id) then raise exception 'finance_v2_stale_approval';end if;
   ref:='SIM-BATCH-'||upper(replace(r.id::text,'-',''))||'-'||upper(replace(i.order_id::text,'-',''));
   proof:=public.finance_v2_owner_record_test_payout(i.order_id,i.approval_revision,i.amount_minor,ref);
   if proof->>'order_id' is distinct from i.order_id::text or (proof->>'amount_minor')::bigint is distinct from i.amount_minor or (proof->>'simulation')::boolean is distinct from true or (proof->>'payable')::boolean is distinct from false then raise exception 'finance_v2_withdrawal_receipt_not_confirmed';end if;
  end loop;
  update private.finance_v2_withdrawal_requests set status='recorded',reference=p_reference,closed_at=clock_timestamp(),reviewed_by=actor,reason=btrim(p_reason) where id=r.id returning * into r;
 elsif p_action='reject' then
  if r.status='approved' then
   for i in select * from private.finance_v2_withdrawal_items where request_id=r.id order by order_id loop
    if not coalesce(public.finance_v2_owner_cancel_test_payout(i.order_id,i.approval_revision,btrim(p_reason)),false) then raise exception 'finance_v2_withdrawal_cancel_not_confirmed';end if;
   end loop;
  end if;
  update private.finance_v2_withdrawal_items set released_at=clock_timestamp() where request_id=r.id;
  update private.finance_v2_withdrawal_requests set status='rejected',closed_at=clock_timestamp(),reviewed_by=actor,reason=btrim(p_reason) where id=r.id returning * into r;
 else raise exception 'finance_v2_invalid_withdrawal_transition';
 end if;
 return jsonb_build_object('id',r.id,'status',r.status,'amount_minor',r.amount_minor,'simulation',true,'payable',false);
end $decision$;

-- No parallel standalone payout entry points after batch cutover.
revoke all on function public.finance_v2_owner_approve_test_payout(uuid,integer,bigint),public.finance_v2_owner_record_test_payout(uuid,integer,bigint,text),public.finance_v2_owner_record_test_payout(uuid,bigint,text),public.finance_v2_owner_cancel_test_payout(uuid,integer,text) from public,anon,authenticated,service_role;
revoke all on function public.finance_v2_my_affiliate_overview(),public.finance_v2_request_test_withdrawal(bigint),public.finance_v2_owner_test_withdrawal_queue(integer,integer),public.finance_v2_owner_review_test_withdrawal(uuid,text,bigint,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_my_affiliate_overview(),public.finance_v2_request_test_withdrawal(bigint),public.finance_v2_owner_test_withdrawal_queue(integer,integer),public.finance_v2_owner_review_test_withdrawal(uuid,text,bigint,text,text,text) to authenticated;
CREATE OR REPLACE FUNCTION public.finance_v2_my_affiliate_earnings()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare affiliate uuid; result jsonb;
begin
 affiliate:=private.bmw_test_affiliate_my_active();
 with rows as (
  select a.order_id,a.capture_at,a.rate_bps,c.commission_minor,
   case when private.finance_v2_account_payment_review(a.account_id) then 'review_required'
    when s.order_id is null then 'publishing_pending'
    when c.order_id is null then 'cost_review_pending'
    when r.order_id is not null then 'simulation_recorded'
    when exists(select 1 from private.finance_v2_withdrawal_items i join private.finance_v2_withdrawal_requests w on w.id=i.request_id where i.order_id=a.order_id and i.released_at is null and w.status in ('requested','approved')) then 'withdrawal_reserved'
    when not coalesce(private.finance_v2_commission_hold_until(a.order_id)<=statement_timestamp(),false) then 'holding_period'
    else 'reviewed_test_only' end status
  from private.finance_v2_first_acquisitions a
  left join private.finance_v2_settlements s on s.order_id=a.order_id
  left join lateral(select cr.order_id,cr.commission_minor from private.finance_v2_commission_cost_reviews cr where cr.order_id=a.order_id order by cr.revision desc limit 1)c on true
  left join private.finance_v2_test_payout_receipts r on r.order_id=a.order_id
  where a.affiliate_id=affiliate and a.eligibility='referred' and a.rate_bps>0
  order by a.capture_at desc,a.order_id limit 101
 ), numbered as (select *,row_number() over(order by capture_at desc,order_id) rn from rows)
 select jsonb_build_object('mode','test','payable',false,
  'rows',coalesce(jsonb_agg(jsonb_build_object('order_id',order_id,'capture_at',capture_at,'rate_bps',rate_bps,'commission_minor',commission_minor,'status',status) order by capture_at desc,order_id) filter(where rn<=100),'[]'::jsonb),
  'has_more',coalesce(bool_or(rn=101),false)) into result from numbered;
 return result;
end $function$;
CREATE OR REPLACE FUNCTION public.bmw_test_affiliate_submit_upi(p_vpa text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a uuid; v text:=lower(btrim(p_vpa));
begin a:=private.bmw_test_affiliate_my_active();if v is null or v!~'^[a-z0-9._-]{2,80}@test$' then raise exception 'use_fictional_test_upi' using errcode='22023';end if;
 if exists(select 1 from private.finance_v2_withdrawal_requests where affiliate_id=a and status in ('requested','approved')) then raise exception 'open_v2_test_withdrawal' using errcode='23514';end if;
 if exists(select 1 from private.bmw_test_affiliate_payouts where affiliate_id=a and status in ('requested','reviewing')) then raise exception 'open_test_payout' using errcode='23514';end if;
 insert into private.bmw_test_affiliate_destinations(affiliate_id,vpa,status) values(a,v,'pending') on conflict(affiliate_id) do update set vpa=excluded.vpa,status='pending',updated_at=now(),reviewed_by=null where private.bmw_test_affiliate_destinations.status<>'pending';
 return found;
end $function$;
CREATE OR REPLACE FUNCTION public.bmw_test_affiliate_request()
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a uuid; n bigint; v text; p uuid;
begin a:=private.bmw_test_affiliate_my_active();
 if exists(select 1 from private.finance_v2_withdrawal_requests where affiliate_id=a and status in ('requested','approved')) then raise exception 'open_v2_test_withdrawal' using errcode='23514';end if;
 select id into p from private.bmw_test_affiliate_payouts where affiliate_id=a and status in ('requested','reviewing');if p is not null then return p;end if;
 select vpa into v from private.bmw_test_affiliate_destinations where affiliate_id=a and status='approved';if v is null then raise exception 'test_upi_approval_required' using errcode='23514';end if;
 select coalesce(sum(e.commission_minor),0) into n from private.bmw_test_affiliate_earnings e where e.affiliate_id=a and not exists(select 1 from private.bmw_test_affiliate_payout_items i where i.order_id=e.order_id);
 if n<50000 then raise exception 'test_minimum_500' using errcode='23514';end if;
 insert into private.bmw_test_affiliate_payouts(affiliate_id,vpa,amount_minor) values(a,v,n) returning id into p;
 insert into private.bmw_test_affiliate_payout_items(order_id,payout_id,amount_minor) select e.order_id,p,e.commission_minor from private.bmw_test_affiliate_earnings e where e.affiliate_id=a and not exists(select 1 from private.bmw_test_affiliate_payout_items i where i.order_id=e.order_id);
 if (select sum(amount_minor) from private.bmw_test_affiliate_payout_items where payout_id=p) is distinct from n then raise exception 'test_payout_amount_changed';end if;return p;
end $function$;
commit;
