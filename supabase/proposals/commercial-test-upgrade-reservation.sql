-- Testing001 proposal only. Review/reserve/cancel credit, NEVER submit a provider order.
-- This is not a payment release: no provider adapter or entitlement writer is installed.
create table private.commercial_test_upgrade_reservation_release(
 singleton boolean primary key check(singleton),enabled boolean not null default false
);
insert into private.commercial_test_upgrade_reservation_release values(true,false);
alter table private.commercial_test_upgrade_reservation_release enable row level security;
revoke all on private.commercial_test_upgrade_reservation_release from public,anon,authenticated,service_role;

create table private.commercial_test_upgrade_reservations(
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null,project_id uuid not null,request_id uuid not null,
 source_order_id uuid not null references private.commercial_test_order_terms(order_id),
 package_id text not null,target_days integer not null check(target_days in(90,365)),
 target_revision integer not null check(target_revision>0),
 target_amount_minor integer not null check(target_amount_minor between 50000 and 10000000),
 credit_minor integer not null check(credit_minor>0),
 amount_due_minor integer not null check(amount_due_minor>0),
 review jsonb not null check(jsonb_typeof(review)='object'),
 created_at timestamptz not null,expires_at timestamptz not null,
 unique(account_id,request_id),
 check(amount_due_minor=target_amount_minor-credit_minor),
 check(expires_at>created_at and expires_at<=created_at+interval '10 minutes'),
 foreign key(package_id,target_days,target_revision) references private.commercial_price_revisions(package_id,days,revision)
);
create index commercial_upgrade_reservation_account_idx on private.commercial_test_upgrade_reservations(account_id,expires_at);
create table private.commercial_test_upgrade_reservation_cancels(
 reservation_id uuid primary key references private.commercial_test_upgrade_reservations(id),
 cancelled_at timestamptz not null default clock_timestamp()
);
alter table private.commercial_test_upgrade_reservations enable row level security;
alter table private.commercial_test_upgrade_reservation_cancels enable row level security;
revoke all on private.commercial_test_upgrade_reservations,private.commercial_test_upgrade_reservation_cancels from public,anon,authenticated,service_role;
create trigger commercial_upgrade_reservation_immutable before update or delete on private.commercial_test_upgrade_reservations for each row execute function private.commercial_test_immutable_evidence();
create trigger commercial_upgrade_cancel_immutable before update or delete on private.commercial_test_upgrade_reservation_cancels for each row execute function private.commercial_test_immutable_evidence();

create or replace function private.commercial_test_assert_new_intent(
 p_owner uuid,p_project uuid,p_reservation uuid default null
) returns void language plpgsql security definer set search_path='' as $$
declare v_bound_here boolean; v_has_history boolean;
begin
 if p_owner is null or p_project is null then raise exception 'commercial_intent_identity_required' using errcode='23514'; end if;
 if current_setting('transaction_isolation')<>'read committed' then
   raise exception 'commercial_intent_requires_read_committed' using errcode='40001';
 end if;
 -- Existing writers already take the same owner lock before the project lock.
 -- The trigger is an additional backstop for every insert path.
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 if not exists(select 1 from public.site_projects p where p.id=p_project and p.owner_user_id=p_owner) then
   raise exception 'commercial_intent_project_not_owned' using errcode='42501';
 end if;

 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=p_owner and b.project_id<>p_project) then
   raise exception 'access_account_already_bound' using errcode='55000';
 end if;

 if exists(select 1 from private.commercial_test_upgrade_reservations u where u.account_id=p_owner and u.expires_at>clock_timestamp() and not exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=u.id)) then
   raise exception 'commercial_existing_upgrade_reservation_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status in ('reserved','provider_unknown','created'))
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created')) then
   raise exception 'commercial_existing_order_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.commercial_test_reservations r where r.account_id=p_owner
    and r.status='reserved' and r.expires_at>clock_timestamp()
    and r.id is distinct from p_reservation) then
   raise exception 'commercial_existing_reservation_requires_resolution' using errcode='55000';
 end if;
 if p_reservation is not null and not exists(
   select 1 from private.commercial_test_reservations r join private.commercial_test_quotes q on q.id=r.quote_id
   where r.id=p_reservation and r.account_id=p_owner and q.account_id=p_owner and q.project_id=p_project
    and r.status='reserved' and r.expires_at>clock_timestamp()) then
   raise exception 'commercial_reservation_not_convertible' using errcode='55000';
 end if;

 -- Never bind a new site when this account has paid/trial/publication history elsewhere.
 -- Grandfather existing bound sites: no deletion, cancellation or forced migration of historic sites.
 select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner and c.claimed_project_id=p_project)
 or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner and b.project_id=p_project)
 or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner and pub.project_id=p_project)
 or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 into v_bound_here;
 if not v_bound_here then
   select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner)
   or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner)
   or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner)
   or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_owner)
   into v_has_history;
   if v_has_history then raise exception 'commercial_account_already_bound_to_site' using errcode='55000'; end if;
 end if;
end $$;
revoke all on function private.commercial_test_assert_new_intent(uuid,uuid,uuid) from public,anon,authenticated,service_role;


create function private.commercial_test_upgrade_reservation_result(r private.commercial_test_upgrade_reservations)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('reservation_id',r.id,'project_id',r.project_id,'request_id',r.request_id,'target_days',r.target_days,'target_revision',r.target_revision,'target_amount_minor',r.target_amount_minor,'unused_credit_minor',r.credit_minor,'amount_due_minor',r.amount_due_minor,'currency','INR','expires_at',r.expires_at,
 'status',case when exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=r.id) then 'cancelled' when r.expires_at<=statement_timestamp() then 'expired' else 'reserved' end,
 'payment_enabled',false,'review_only',true,'requires_verified_refund_check',true)
$$;
revoke all on function private.commercial_test_upgrade_reservation_result(private.commercial_test_upgrade_reservations) from public,anon,authenticated,service_role;
create function public.commercial_test_reserve_upgrade_review(p_project uuid,p_target_days integer,p_request uuid,p_expected_source_order uuid,p_expected_revision integer,p_expected_due_minor integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r private.commercial_test_upgrade_reservations%rowtype; q jsonb; at_time timestamptz; until_time timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 if p_project is null or p_target_days is null or p_target_days not in(90,365) or p_request is null or p_expected_source_order is null or p_expected_revision is null or p_expected_revision<1 or p_expected_due_minor is null or p_expected_due_minor<=0 then raise exception 'commercial_upgrade_reservation_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||p_project::text,0));
 select * into r from private.commercial_test_upgrade_reservations where account_id=actor and request_id=p_request;
 if found then
  if (r.project_id,r.target_days,r.source_order_id,r.target_revision,r.amount_due_minor) is distinct from (p_project,p_target_days,p_expected_source_order,p_expected_revision,p_expected_due_minor) then raise exception 'commercial_upgrade_request_conflict';end if;
  return private.commercial_test_upgrade_reservation_result(r);
 end if;
 perform 1 from private.commercial_test_upgrade_reservation_release where singleton and enabled for share;
 if not found then raise exception 'commercial_upgrade_reservation_disabled';end if;
 q:=public.commercial_test_review_upgrade(p_project,p_target_days);
 if (q->>'source_order_id')::uuid is distinct from p_expected_source_order or (q->>'target_revision')::integer is distinct from p_expected_revision or (q->>'amount_due_minor')::integer is distinct from p_expected_due_minor then raise exception 'commercial_upgrade_review_changed';end if;
 -- Zero credit is an ordinary new purchase, not an upgrade reservation.
 if coalesce((q->>'unused_credit_minor')::int,0)<=0 then raise exception 'commercial_upgrade_credit_unavailable';end if;
 at_time:=clock_timestamp();
 until_time:=least(at_time+interval '10 minutes',(q->>'source_expires_at')::timestamptz);
 if until_time<=at_time then raise exception 'commercial_upgrade_review_expired';end if;
 insert into private.commercial_test_upgrade_reservations(account_id,project_id,request_id,source_order_id,package_id,target_days,target_revision,target_amount_minor,credit_minor,amount_due_minor,review,created_at,expires_at)
 values(actor,p_project,p_request,p_expected_source_order,q->>'package_id',p_target_days,p_expected_revision,(q->>'target_amount_minor')::int,(q->>'unused_credit_minor')::int,p_expected_due_minor,q,at_time,until_time) returning * into r;
 return private.commercial_test_upgrade_reservation_result(r);
end $$;
create function public.commercial_test_cancel_upgrade_review(p_reservation uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r private.commercial_test_upgrade_reservations%rowtype;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select * into r from private.commercial_test_upgrade_reservations where id=p_reservation and account_id=actor;
 if not found then raise insufficient_privilege;end if;
 -- No provider order can exist in this proposal. Once submission is supported,
 -- cancellation must additionally prove no provider submission occurred.
 insert into private.commercial_test_upgrade_reservation_cancels(reservation_id) values(r.id) on conflict do nothing;
 return true;
end $$;
create function public.commercial_test_my_upgrade_review_reservation()
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();r private.commercial_test_upgrade_reservations%rowtype;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 select * into r from private.commercial_test_upgrade_reservations x where x.account_id=actor and x.expires_at>clock_timestamp() and not exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=x.id) order by x.created_at desc limit 1;
 if not found then return null;end if;
 return private.commercial_test_upgrade_reservation_result(r);
end $$;
revoke all on function public.commercial_test_reserve_upgrade_review(uuid,integer,uuid,uuid,integer,integer),public.commercial_test_cancel_upgrade_review(uuid),public.commercial_test_my_upgrade_review_reservation() from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_reserve_upgrade_review(uuid,integer,uuid,uuid,integer,integer),public.commercial_test_cancel_upgrade_review(uuid),public.commercial_test_my_upgrade_review_reservation() to authenticated;
