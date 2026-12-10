-- Finance V2: a single immutable order snapshot replaces quote/reservation
-- variants. This foundation is closed to payment initiation. No provider call
-- or publication write exists in this module.
create table private.finance_v2_checkout_release (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 pilot_account_id uuid,
 pilot_until timestamptz,
 check((pilot_account_id is null)=(pilot_until is null)),
 check(not enabled or pilot_account_id is not null)
);
insert into private.finance_v2_checkout_release(singleton) values(true);
create table private.finance_v2_orders (
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null,
 project_id uuid not null,
 draft_id uuid not null,
 draft_revision bigint not null check(draft_revision>0),
 package_id text not null check(package_id in ('tpl_biostudio_v1','tpl_skillbridge_education_v1')),
 plan_id uuid not null,
 plan_revision integer not null,
 request_id uuid not null,
 plan_label text not null,
 duration_days integer not null check(duration_days between 1 and 3650),
 amount_minor integer not null check(amount_minor between 1000 and 10000000),
 regular_minor integer not null check(regular_minor>=amount_minor and regular_minor<=10000000),
 price_reason text not null check(price_reason in ('regular','first_purchase')),
 affiliate_bps integer not null check(affiliate_bps between 0 and 5000),
 currency text not null default 'INR' check(currency='INR'),
 payment_mode text not null default 'test' check(payment_mode='test'),
 created_at timestamptz not null default clock_timestamp(),
 status text not null default 'reserved' check(status in ('reserved','cancelled')),
 cancelled_at timestamptz,
 foreign key(plan_id,plan_revision) references private.finance_v2_plan_revisions(plan_id,revision),
 unique(account_id,request_id),
 check((status='cancelled')=(cancelled_at is not null))
);
create unique index finance_v2_one_open_order on private.finance_v2_orders(account_id) where status='reserved';
alter table private.finance_v2_orders enable row level security;
alter table private.finance_v2_checkout_release enable row level security;
revoke all on private.finance_v2_orders,private.finance_v2_checkout_release from public,anon,authenticated,service_role;

create function private.finance_v2_pilot_allowed(p_actor uuid) returns boolean
language sql security definer set search_path='' as $$
 select coalesce((select enabled and pilot_account_id=p_actor and pilot_until>clock_timestamp() from private.finance_v2_checkout_release where singleton),false)
$$;
revoke all on function private.finance_v2_pilot_allowed(uuid) from public,anon,authenticated,service_role;

create function private.finance_v2_price(p_actor uuid,p_draft uuid,p_plan uuid,p_revision integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.site_drafts%rowtype; v private.finance_v2_plan_revisions%rowtype; first_purchase boolean; due integer;
begin
 if p_actor is null or p_actor is distinct from auth.uid() or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select s.* into d from public.site_drafts s join public.site_projects p on p.id=s.project_id and p.owner_user_id=s.owner_user_id
 join public.site_package_releases rel on (rel.package_id,rel.package_version,rel.schema_version)=(s.package_id,s.package_version,s.schema_version)
 where s.id=p_draft and s.owner_user_id=p_actor and p.status in ('draft','published') and rel.is_active;
 if not found then raise exception 'finance_v2_draft_not_owned_or_available' using errcode='42501';end if;
 select r.* into v from private.finance_v2_plans p cross join lateral(select * from private.finance_v2_plan_revisions x where x.plan_id=p.id order by x.revision desc limit 1) r
 where p.id=p_plan and p.package_id=d.package_id;
 if not found or not v.enabled or v.revision is distinct from p_revision then raise exception 'finance_v2_price_changed' using errcode='40001';end if;
 -- Do not regrant first-purchase discounts to historically paid accounts.
 -- Verified V2 capture evidence must be included when settlement is installed.
 first_purchase:=not exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_actor and o.status='paid')
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_actor and o.status='paid')
 and not exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_actor and o.status='paid')
 and not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_actor);
 due:=case when first_purchase and v.first_amount_minor is not null then v.first_amount_minor else v.amount_minor end;
 return jsonb_build_object('plan_id',v.plan_id,'revision',v.revision,'label',v.label,'days',v.days,'amount_minor',due,'regular_minor',v.amount_minor,'price_reason',case when due<v.amount_minor then 'first_purchase' else 'regular' end,'currency','INR','project_id',d.project_id,'draft_id',d.id,'draft_revision',d.revision,'package_id',d.package_id,'payment_enabled',private.finance_v2_pilot_allowed(p_actor));
end $$;
revoke all on function private.finance_v2_price(uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;

create function public.finance_v2_review_plan(p_draft uuid,p_plan uuid,p_revision integer) returns jsonb
language sql security definer set search_path='' as $$
 select private.finance_v2_price(auth.uid(),p_draft,p_plan,p_revision)
$$;
revoke all on function public.finance_v2_review_plan(uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_review_plan(uuid,uuid,integer) to authenticated;

create function private.finance_v2_order_view(o private.finance_v2_orders) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',o.id,'project_id',o.project_id,'draft_id',o.draft_id,'draft_revision',o.draft_revision,'plan_id',o.plan_id,'revision',o.plan_revision,'label',o.plan_label,'days',o.duration_days,'amount_minor',o.amount_minor,'regular_minor',o.regular_minor,'price_reason',o.price_reason,'currency',o.currency,'payment_mode',o.payment_mode,'status',o.status,'created_at',o.created_at)
$$;
revoke all on function private.finance_v2_order_view(private.finance_v2_orders) from public,anon,authenticated,service_role;

create function public.finance_v2_my_order() returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); o private.finance_v2_orders%rowtype;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select * into o from private.finance_v2_orders where account_id=actor and status='reserved';
 return jsonb_build_object('payment_enabled',private.finance_v2_pilot_allowed(actor),'order',case when o.id is null then null else private.finance_v2_order_view(o) end);
end $$;
revoke all on function public.finance_v2_my_order() from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_my_order() to authenticated;

create function public.finance_v2_reserve_order(p_draft uuid,p_plan uuid,p_revision integer,p_expected_amount_minor integer,p_expected_draft_revision bigint,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); q jsonb; o private.finance_v2_orders%rowtype; d public.site_drafts%rowtype; rate integer;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 if p_request is null or p_expected_amount_minor is null or p_expected_draft_revision is null then raise exception 'finance_v2_order_identity_required' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 -- Exact replay stays available even if catalogue price or pilot changes.
 select * into o from private.finance_v2_orders where account_id=actor and request_id=p_request;
 if found then
  if (o.draft_id,o.plan_id,o.plan_revision,o.amount_minor,o.draft_revision) is distinct from (p_draft,p_plan,p_revision,p_expected_amount_minor,p_expected_draft_revision) then raise exception 'finance_v2_request_conflict' using errcode='23505';end if;
  return private.finance_v2_order_view(o);
 end if;
 perform 1 from private.finance_v2_checkout_release where singleton for share;
 if not private.finance_v2_pilot_allowed(actor) then raise exception 'finance_v2_checkout_closed' using errcode='55000';end if;
 if exists(select 1 from private.finance_v2_orders where account_id=actor and status='reserved') then raise exception 'finance_v2_existing_order' using errcode='55000';end if;
 select * into d from public.site_drafts where id=p_draft and owner_user_id=actor;
 if not found then raise exception 'finance_v2_draft_not_owned_or_available' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(d.project_id::text,0));
 -- Temporary compatibility guard for outstanding old orders and site bindings.
 -- Must be consolidated into one cross-generation guard before pilot release.
 perform private.commercial_test_assert_new_intent(actor,d.project_id,null);
 if not private.site_preview_publishing_release_ready() or not private.site_studio_schema_installation_ready() or not private.site_legal_public_access_allowed(d.project_id)
 or not private.site_legal_action_allowed(actor,d.project_id,p_draft,p_expected_draft_revision)
 or private.test_checkout_state(d.project_id,actor,clock_timestamp()) not in ('new','trial','active','renewal','complimentary')
 then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
 perform pg_advisory_xact_lock(hashtextextended('finance_v2_catalogue:'||d.package_id,0));
 q:=private.finance_v2_price(actor,p_draft,p_plan,p_revision);
 if (q->>'amount_minor')::integer is distinct from p_expected_amount_minor or (q->>'draft_revision')::bigint is distinct from p_expected_draft_revision then raise exception 'finance_v2_price_or_draft_changed' using errcode='40001';end if;
 select affiliate_bps into strict rate from private.finance_v2_plan_revisions where plan_id=p_plan and revision=p_revision;
 insert into private.finance_v2_orders(account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps)
 values(actor,d.project_id,p_draft,p_expected_draft_revision,d.package_id,p_plan,p_revision,p_request,q->>'label',(q->>'days')::integer,p_expected_amount_minor,(q->>'regular_minor')::integer,q->>'price_reason',rate) returning * into o;
 return private.finance_v2_order_view(o);
end $$;
revoke all on function public.finance_v2_reserve_order(uuid,uuid,integer,integer,bigint,uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_reserve_order(uuid,uuid,integer,integer,bigint,uuid) to authenticated;

create function public.finance_v2_cancel_unstarted(p_order uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); o private.finance_v2_orders%rowtype;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select * into o from private.finance_v2_orders where id=p_order and account_id=actor for update;
 if not found then raise exception 'finance_v2_order_not_owned' using errcode='42501';end if;
 if o.status='cancelled' then return true;end if;
 if o.status<>'reserved' then raise exception 'finance_v2_order_requires_recovery' using errcode='55000';end if;
 update private.finance_v2_orders set status='cancelled',cancelled_at=clock_timestamp() where id=o.id;
 return true;
end $$;
revoke all on function public.finance_v2_cancel_unstarted(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_cancel_unstarted(uuid) to authenticated;
