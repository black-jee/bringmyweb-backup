-- PROPOSAL ONLY: requires live publishing and live upgrade ledgers.
-- No provider refund calls or entitlement mutation. All API grants remain closed.
begin;
create or replace function public.get_my_site_live_payment_history(
 p_project_id uuid default null, p_limit integer default 50
) returns table(
 project_id uuid, order_id uuid, order_kind text, plan_id text, amount_minor integer,
 currency text, duration_days integer, order_status text, customer_payment_status text,
 receipt_reference text, provider_order_reference_masked text, provider_payment_reference_masked text,
 order_created_at timestamptz, provider_order_created_at timestamptz, paid_at timestamptz
)
language plpgsql stable security definer set search_path=''
as $fn$
declare v_owner uuid:=auth.uid();
begin
 if v_owner is null then raise exception 'site_authentication_required' using errcode='28000'; end if;
 if p_project_id is not null and not exists(select 1 from public.site_projects p where p.id=p_project_id and p.owner_user_id=v_owner) then
   raise exception 'site_operation_not_authorized' using errcode='42501';
 end if;
 return query
 with history as (
 select o.project_id,o.id,'publishing'::text as kind,o.plan_id,o.amount_minor,o.currency,o.duration_days,o.status,
 o.receipt,o.provider_order_id,o.provider_payment_id,o.created_at,o.provider_order_created_at,o.paid_at,
 exists(select 1 from private.site_publishing_payment_evidence e where e.order_id=o.id and e.payment_mode='live'
   and e.provider_order_id=o.provider_order_id and e.provider_payment_id=o.provider_payment_id
   and e.amount_minor=o.amount_minor and e.currency=o.currency and e.processing_status='processed' and e.processed_at is not null) as verified
 from private.site_publishing_orders o where o.payment_mode='live' and o.owner_user_id=v_owner
 union all
 select o.project_id,o.id,'upgrade',o.target_plan_id,o.amount_due_minor::integer,'INR',o.target_duration_days,o.status,
 o.receipt,o.provider_order_id,o.provider_payment_id,o.created_at,null::timestamptz,o.paid_at,
 exists(select 1 from private.site_live_payment_upgrade_webhook_events e where e.upgrade_order_id=o.id
   and e.provider_payment_id=o.provider_payment_id and e.processing_status='processed' and e.processed_at is not null)
 from private.site_live_payment_upgrade_orders o where o.owner_user_id=v_owner
 )
 select h.project_id,h.id,h.kind,h.plan_id,h.amount_minor,h.currency,h.duration_days,h.status,
 case when h.status='paid' and h.verified then 'paid' when h.status='paid' then 'checking_payment'
 when h.status='failed' then 'failed' when h.status='provider_unknown' then 'checking_payment'
 when h.status in ('reserved','pending','requesting') then 'preparing' when h.status='created' then 'awaiting_payment' else 'processing' end,
 left(h.receipt,8)||'…'||right(h.receipt,4),
 case when h.provider_order_id is not null then 'order_…'||right(h.provider_order_id,4) end,
 case when h.provider_payment_id is not null then 'pay_…'||right(h.provider_payment_id,4) end,
 h.created_at,h.provider_order_created_at,h.paid_at
 from history h join public.site_projects p on p.id=h.project_id and p.owner_user_id=v_owner
 where p_project_id is null or h.project_id=p_project_id
 order by h.created_at desc,h.id desc limit least(greatest(coalesce(p_limit,50),1),100);
end;
$fn$;
revoke all on function public.get_my_site_live_payment_history(uuid,integer) from public,anon,authenticated,service_role;

-- A review is a request for investigation, never a promise or execution of a refund.
-- Orders retain their original immutable payment records.
create table private.site_live_payment_refund_reviews(
 id uuid primary key default gen_random_uuid(),
 owner_user_id uuid not null,
 project_id uuid not null,
 publishing_order_id uuid references private.site_publishing_orders(id) on delete restrict,
 upgrade_order_id uuid references private.site_live_payment_upgrade_orders(id) on delete restrict,
 reason text not null check(char_length(reason) between 10 and 1000),
 status text not null default 'requested' check(status in ('requested','under_review','declined','resolved')),
 created_at timestamptz not null default statement_timestamp(),
 check(num_nonnulls(publishing_order_id,upgrade_order_id)=1),
 unique(publishing_order_id),unique(upgrade_order_id)
);
alter table private.site_live_payment_refund_reviews enable row level security;
revoke all on private.site_live_payment_refund_reviews from public,anon,authenticated,service_role;
create or replace function public.request_my_site_live_refund_review(p_order_id uuid,p_order_kind text,p_reason text)
returns uuid language plpgsql security definer set search_path=''
as $fn$
declare v_owner uuid:=auth.uid(); v_project uuid; v_review uuid;
begin
 if v_owner is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 if p_order_id is null or p_order_kind is null or p_order_kind not in ('publishing','upgrade') or p_reason is null
 or char_length(btrim(p_reason)) not between 10 and 1000 then raise exception 'invalid_refund_review_request' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
 if p_order_kind='publishing' then
   select o.project_id into v_project from private.site_publishing_orders o
   where o.id=p_order_id and o.owner_user_id=v_owner and o.payment_mode='live'
   and exists(select 1 from private.site_publishing_payment_evidence e where e.order_id=o.id and e.payment_mode='live'
   and e.provider_order_id=o.provider_order_id and e.amount_minor=o.amount_minor and e.currency=o.currency);
 else
   select o.project_id into v_project from private.site_live_payment_upgrade_orders o
   where o.id=p_order_id and o.owner_user_id=v_owner
   and exists(select 1 from private.site_live_payment_upgrade_webhook_events e where e.upgrade_order_id=o.id);
 end if;
 if v_project is null or not exists(select 1 from public.site_projects p where p.id=v_project and p.owner_user_id=v_owner) then
   raise exception 'payment_review_not_available' using errcode='42501';
 end if;
 if p_order_kind='publishing' then
   insert into private.site_live_payment_refund_reviews(owner_user_id,project_id,publishing_order_id,reason)
   values(v_owner,v_project,p_order_id,btrim(p_reason)) on conflict(publishing_order_id) do nothing;
   select r.id into v_review from private.site_live_payment_refund_reviews r where r.publishing_order_id=p_order_id and r.owner_user_id=v_owner;
 else
   insert into private.site_live_payment_refund_reviews(owner_user_id,project_id,upgrade_order_id,reason)
   values(v_owner,v_project,p_order_id,btrim(p_reason)) on conflict(upgrade_order_id) do nothing;
   select r.id into v_review from private.site_live_payment_refund_reviews r where r.upgrade_order_id=p_order_id and r.owner_user_id=v_owner;
 end if;
 if v_review is null then raise exception 'payment_review_not_available' using errcode='42501'; end if;
 return v_review;
end;
$fn$;
revoke all on function public.request_my_site_live_refund_review(uuid,text,text) from public,anon,authenticated,service_role;
create or replace function public.get_my_site_live_refund_reviews(p_order_ids uuid[])
returns table(order_id uuid,order_kind text,review_id uuid,review_status text,requested_at timestamptz)
language sql stable security definer set search_path=''
as $fn$
 select coalesce(r.publishing_order_id,r.upgrade_order_id),
 case when r.publishing_order_id is not null then 'publishing' else 'upgrade' end,
 r.id,r.status,r.created_at
 from private.site_live_payment_refund_reviews r join public.site_projects p on p.id=r.project_id and p.owner_user_id=auth.uid()
 where r.owner_user_id=auth.uid() and cardinality(p_order_ids)<=50
 and coalesce(r.publishing_order_id,r.upgrade_order_id)=any(p_order_ids)
$fn$;
revoke all on function public.get_my_site_live_refund_reviews(uuid[]) from public,anon,authenticated,service_role;
commit;
