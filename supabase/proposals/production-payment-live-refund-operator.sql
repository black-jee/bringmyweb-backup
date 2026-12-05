-- Review only. No provider refund request, billing write or entitlement change.
begin;
create table private.site_live_refund_operator_settings(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.site_live_refund_operator_settings values(true,false);
alter table private.site_live_refund_operator_settings enable row level security;
revoke all on private.site_live_refund_operator_settings from public,anon,authenticated,service_role;
create table private.site_live_refund_review_events(
 id uuid primary key default gen_random_uuid(),
 review_id uuid not null references private.site_live_payment_refund_reviews(id) on delete restrict,
 actor_user_id uuid references auth.users(id) on delete set null,
 previous_status text not null check(previous_status in ('requested','under_review')),
 next_status text not null check(next_status in ('under_review','declined','resolved')),
 created_at timestamptz not null default clock_timestamp(),
 check((previous_status='requested' and next_status='under_review') or (previous_status='under_review' and next_status in ('declined','resolved')))
);
alter table private.site_live_refund_review_events enable row level security;
revoke all on private.site_live_refund_review_events from public,anon,authenticated,service_role;
create index live_refund_queue_cursor_idx on private.site_live_payment_refund_reviews(status,created_at desc,id desc);
create function private.require_live_refund_operator()
returns void language plpgsql security definer set search_path='' as $fn$
begin
 perform private.require_site_customer_support_owner();
 perform 1 from private.site_live_refund_operator_settings s where s.singleton and s.enabled for share;
 if not found then raise exception 'live_refund_operator_not_released' using errcode='42501';end if;
end;$fn$;
revoke all on function private.require_live_refund_operator() from public,anon,authenticated,service_role;

create function public.list_site_live_refund_reviews(p_status text default null,p_limit integer default 50,p_before timestamptz default null,p_before_id uuid default null)
returns table(review_id uuid,order_kind text,order_id uuid,project_id uuid,review_status text,reason text,amount_minor bigint,currency text,provider_payment_reference_masked text,requested_at timestamptz)
language plpgsql security definer set search_path='' as $fn$
begin
 perform private.require_live_refund_operator();
 if (p_status is not null and p_status not in ('requested','under_review','declined','resolved')) or p_limit is null or p_limit not between 1 and 100 or ((p_before is null)<>(p_before_id is null))
 then raise exception 'invalid_review_queue_filter' using errcode='22023';end if;
 return query select r.id,case when r.publishing_order_id is not null then 'publishing' else 'upgrade' end,
 coalesce(r.publishing_order_id,r.upgrade_order_id),r.project_id,r.status,r.reason,
 coalesce(o.amount_minor::bigint,u.amount_due_minor),'INR'::text,
 case when coalesce(o.provider_payment_id,u.provider_payment_id) is not null then 'pay_…'||right(coalesce(o.provider_payment_id,u.provider_payment_id),4) end,r.created_at
 from private.site_live_payment_refund_reviews r
 left join private.site_publishing_orders o on o.id=r.publishing_order_id and o.payment_mode='live'
 left join private.site_live_payment_upgrade_orders u on u.id=r.upgrade_order_id
 where (o.id is not null or u.id is not null) and (p_status is null or r.status=p_status)
 and (p_before is null or (r.created_at,r.id)<(p_before,p_before_id))
 order by r.created_at desc,r.id desc limit p_limit;
end;$fn$;
revoke all on function public.list_site_live_refund_reviews(text,integer,timestamptz,uuid) from public,anon,authenticated,service_role;

create function public.transition_site_live_refund_review(p_review_id uuid,p_expected_status text,p_next_status text)
returns text language plpgsql security definer set search_path='' as $fn$
declare v_actor uuid:=auth.uid();v_status text;
begin
 perform private.require_live_refund_operator();
 if p_review_id is null or p_expected_status is null or p_next_status is null
 or not ((p_expected_status='requested' and p_next_status='under_review') or (p_expected_status='under_review' and p_next_status in ('declined','resolved')))
 then raise exception 'invalid_review_transition' using errcode='22023';end if;
 if not coalesce(private.is_active_account_for_write(),false) then raise exception 'account_unavailable' using errcode='42501';end if;
 select r.status into v_status from private.site_live_payment_refund_reviews r where r.id=p_review_id for update;
 if not found then raise exception 'review_not_found' using errcode='P0002';end if;
 if v_status is distinct from p_expected_status then raise exception 'review_status_changed' using errcode='40001';end if;
 update private.site_live_payment_refund_reviews r set status=p_next_status where r.id=p_review_id;
 insert into private.site_live_refund_review_events(review_id,actor_user_id,previous_status,next_status) values(p_review_id,v_actor,v_status,p_next_status);
 return p_next_status;
end;$fn$;
revoke all on function public.transition_site_live_refund_review(uuid,text,text) from public,anon,authenticated,service_role;
commit;
