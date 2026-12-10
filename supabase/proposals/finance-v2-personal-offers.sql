-- Closed proposal: account-specific discount, one successful redemption per account/plan.
-- Requires refund/dispute review proposal; this reserve definition supersedes the
-- reserve portion of payment-review-fence. Apply only in a combined reviewed package.
create table private.finance_v2_personal_offer_revisions(
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null,plan_id uuid not null,plan_revision integer not null,
 revision integer not null check(revision>0),discount_bps integer not null check(discount_bps between 1 and 9000),
 enabled boolean not null,expires_at timestamptz not null check(isfinite(expires_at)),
 reason text not null check(length(reason) between 5 and 500),changed_by uuid not null,
 created_at timestamptz not null default clock_timestamp(),
 unique(account_id,plan_id,revision),
 foreign key(plan_id,plan_revision) references private.finance_v2_plan_revisions(plan_id,revision)
);
create table private.finance_v2_offer_bindings(
 order_id uuid primary key references private.finance_v2_orders(id),
 account_id uuid not null,plan_id uuid not null,
 offer_revision_id uuid not null references private.finance_v2_personal_offer_revisions(id),
 amount_minor integer not null check(amount_minor>=1000),
 bound_at timestamptz not null default clock_timestamp()
);
create index finance_v2_offer_account_plan on private.finance_v2_offer_bindings(account_id,plan_id);
alter table private.finance_v2_personal_offer_revisions enable row level security;
alter table private.finance_v2_offer_bindings enable row level security;
revoke all on private.finance_v2_personal_offer_revisions,private.finance_v2_offer_bindings from public,anon,authenticated,service_role;
create trigger finance_v2_offer_revision_immutable before update or delete on private.finance_v2_personal_offer_revisions for each row execute function private.finance_v2_refund_immutable();
create trigger finance_v2_offer_binding_immutable before update or delete on private.finance_v2_offer_bindings for each row execute function private.finance_v2_refund_immutable();
alter table private.finance_v2_orders drop constraint finance_v2_orders_price_reason_check;
alter table private.finance_v2_orders add constraint finance_v2_orders_price_reason_check check(price_reason in ('regular','first_purchase','personal_offer'));

create function public.finance_v2_owner_save_personal_offer(p_account uuid,p_plan uuid,p_plan_revision integer,p_expected_revision integer,p_discount_bps integer,p_enabled boolean,p_expires timestamptz,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); v private.finance_v2_plan_revisions%rowtype; previous integer; result private.finance_v2_personal_offer_revisions%rowtype; at_time timestamptz; package text;
begin
 if not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_owner_unavailable' using errcode='42501';end if;
 if p_account is null or p_plan is null or p_plan_revision is null or p_expected_revision is null or p_expected_revision<0 or p_discount_bps is null or p_discount_bps not between 1 and 9000 or p_enabled is null or p_expires is null or not isfinite(p_expires) or p_reason is null or length(trim(p_reason)) not between 5 and 500 then raise exception 'finance_v2_offer_invalid' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_account::text,0));
 if not exists(select 1 from auth.users u where u.id=p_account and (not p_enabled or ((u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)))) then raise exception 'finance_v2_offer_account_unavailable' using errcode='55000';end if;
 select package_id into strict package from private.finance_v2_plans where id=p_plan;
 perform pg_advisory_xact_lock(hashtextextended('finance_v2_catalogue:'||package,0));
 select * into strict v from private.finance_v2_plan_revisions where plan_id=p_plan and revision=p_plan_revision;
 if p_enabled and (not v.enabled or exists(select 1 from private.finance_v2_plan_revisions x where x.plan_id=p_plan and x.revision>p_plan_revision)) then raise exception 'finance_v2_price_changed' using errcode='40001';end if;
 at_time:=clock_timestamp();
 if p_enabled and (p_expires<=at_time or p_expires>at_time+interval '365 days') then raise exception 'finance_v2_offer_expiry_invalid' using errcode='22023';end if;
 select coalesce(max(revision),0) into previous from private.finance_v2_personal_offer_revisions where account_id=p_account and plan_id=p_plan;
 if previous<>p_expected_revision then raise exception 'finance_v2_offer_revision_conflict' using errcode='40001';end if;
 if p_enabled and exists(select 1 from private.finance_v2_offer_bindings b join private.finance_v2_orders o on o.id=b.order_id where b.account_id=p_account and b.plan_id=p_plan and (o.status<>'cancelled' or exists(select 1 from private.finance_v2_captures c where c.order_id=o.id))) then raise exception 'finance_v2_offer_already_bound' using errcode='55000';end if;
 insert into private.finance_v2_personal_offer_revisions(account_id,plan_id,plan_revision,revision,discount_bps,enabled,expires_at,reason,changed_by)
 values(p_account,p_plan,p_plan_revision,previous+1,p_discount_bps,p_enabled,p_expires,trim(p_reason),actor) returning * into result;
 return to_jsonb(result)-'changed_by'-'reason';
end $$;
revoke all on function public.finance_v2_owner_save_personal_offer(uuid,uuid,integer,integer,integer,boolean,timestamptz,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_save_personal_offer(uuid,uuid,integer,integer,integer,boolean,timestamptz,text) to authenticated;
-- An exact account lookup, no public customer directory.
create function public.finance_v2_owner_personal_offers(p_account uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); result jsonb;
begin
 if not coalesce(private.is_active_account(),false) or p_account is null then raise exception 'finance_v2_owner_unavailable' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.plan_id),'[]'::jsonb) into result from (
 select distinct on(plan_id) plan_id,plan_revision,revision,discount_bps,enabled,expires_at,id from private.finance_v2_personal_offer_revisions where account_id=p_account order by plan_id,revision desc limit 100) x;
 return result;
end $$;
revoke all on function public.finance_v2_owner_personal_offers(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_personal_offers(uuid) to authenticated;
-- The installed price function is the baseline; the reserve guard requires the
-- payment review helper. Do not install this in parallel with a different patch.
do $$begin if md5(pg_get_functiondef('private.finance_v2_price(uuid,uuid,uuid,integer)'::regprocedure)) is distinct from '30c9477757005cc52fccf4bd367c1ad0' then raise exception 'finance_v2_offer_price_baseline_changed';end if;end $$;
CREATE OR REPLACE FUNCTION private.finance_v2_price(p_actor uuid, p_draft uuid, p_plan uuid, p_revision integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d public.site_drafts%rowtype; v private.finance_v2_plan_revisions%rowtype; first_purchase boolean; due integer; offer private.finance_v2_personal_offer_revisions%rowtype; reason text; offer_due integer;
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
 and not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_actor)
 and not exists(select 1 from private.finance_v2_orders o join private.finance_v2_captures c on c.order_id=o.id where o.account_id=p_actor);
 due:=case when first_purchase and v.first_amount_minor is not null then v.first_amount_minor else v.amount_minor end;
 reason:=case when due<v.amount_minor then 'first_purchase' else 'regular' end;
 select x.* into offer from private.finance_v2_personal_offer_revisions x
 where x.account_id=p_actor and x.plan_id=p_plan order by x.revision desc limit 1;
 if found and offer.enabled and offer.expires_at>clock_timestamp() and offer.plan_revision=p_revision
 and not exists(select 1 from private.finance_v2_offer_bindings b join private.finance_v2_orders o on o.id=b.order_id where b.account_id=p_actor and b.plan_id=p_plan and (o.status<>'cancelled' or exists(select 1 from private.finance_v2_captures c where c.order_id=o.id))) then
  offer_due:=greatest(1000,ceil(v.amount_minor::numeric*(10000-offer.discount_bps)/10000)::integer);
  if offer_due<due then due:=offer_due;reason:='personal_offer';else offer.id:=null;end if;
 else offer.id:=null;end if;
 return jsonb_build_object('plan_id',v.plan_id,'revision',v.revision,'label',v.label,'days',v.days,'amount_minor',due,'regular_minor',v.amount_minor,'price_reason',reason,'offer_revision_id',offer.id,'currency','INR','project_id',d.project_id,'draft_id',d.id,'draft_revision',d.revision,'package_id',d.package_id,'payment_enabled',private.finance_v2_pilot_allowed(p_actor));
end $function$;
do $$begin if md5(pg_get_functiondef('public.finance_v2_reserve_order(uuid,uuid,integer,integer,bigint,uuid)'::regprocedure)) is distinct from 'fc0eac683f7c014a65509b2661214cbf' then raise exception 'finance_v2_offer_reserve_baseline_changed';end if;end $$;
CREATE OR REPLACE FUNCTION public.finance_v2_reserve_order(p_draft uuid, p_plan uuid, p_revision integer, p_expected_amount_minor integer, p_expected_draft_revision bigint, p_request uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 if private.finance_v2_account_payment_review(actor) then raise exception 'finance_v2_payment_review_required' using errcode='55000';end if;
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
 or (private.test_checkout_state(d.project_id,actor,clock_timestamp()) not in ('new','trial','active','renewal') or (private.test_checkout_state(d.project_id,actor,clock_timestamp()) in ('active','renewal') and not exists(select 1 from public.site_billing_accounts b0 where b0.project_id=d.project_id and b0.owner_user_id=actor and b0.pricing_version='bmw-finance-v2-test')))
 then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
 perform pg_advisory_xact_lock(hashtextextended('finance_v2_catalogue:'||d.package_id,0));
 q:=private.finance_v2_price(actor,p_draft,p_plan,p_revision);
 if (q->>'amount_minor')::integer is distinct from p_expected_amount_minor or (q->>'draft_revision')::bigint is distinct from p_expected_draft_revision then raise exception 'finance_v2_price_or_draft_changed' using errcode='40001';end if;
 select affiliate_bps into strict rate from private.finance_v2_plan_revisions where plan_id=p_plan and revision=p_revision;
 insert into private.finance_v2_orders(account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps)
 values(actor,d.project_id,p_draft,p_expected_draft_revision,d.package_id,p_plan,p_revision,p_request,q->>'label',(q->>'days')::integer,p_expected_amount_minor,(q->>'regular_minor')::integer,q->>'price_reason',rate) returning * into o;
 if q->>'price_reason'='personal_offer' then
  insert into private.finance_v2_offer_bindings(order_id,account_id,plan_id,offer_revision_id,amount_minor) values(o.id,actor,o.plan_id,(q->>'offer_revision_id')::uuid,o.amount_minor);
 end if;
 return private.finance_v2_order_view(o);
end $function$;
-- A fixed revision, no discount stacking, ₹10 minimum (separate free pass).
-- Redemption is per account/plan, even after later revisions; preserve capture evidence.
