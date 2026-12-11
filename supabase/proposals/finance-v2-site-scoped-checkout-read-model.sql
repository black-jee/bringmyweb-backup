-- REVIEW PROPOSAL ONLY. Never install on Production. Requires paired UI support and integration testing.
-- Baseline observed read-only in Testing001 on 11 December 2026.
begin;
do $$ begin
 if md5(pg_get_functiondef('public.finance_v2_publish_state(uuid)'::regprocedure)) is distinct from 'eedd5ef2eed0bed83787d0424cfc4a4c' then raise exception 'publish read model baseline changed';end if;
 if md5(pg_get_functiondef('private.finance_v2_assert_paid_intent(uuid,uuid,uuid)'::regprocedure)) is distinct from '9c48814805d128d93991ea3f72e9ddc0' then raise exception 'paid intent baseline changed';end if;
end $$;
CREATE OR REPLACE FUNCTION public.finance_v2_publish_state(p_draft uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); d public.site_drafts%rowtype; o private.finance_v2_orders%rowtype; p private.finance_v2_provider_orders%rowtype; b public.site_billing_accounts%rowtype; v record; choices jsonb:='[]'::jsonb; state text; block text; q jsonb;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select x.* into d from public.site_drafts x join public.site_projects s on s.id=x.project_id and s.owner_user_id=x.owner_user_id
 join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(x.package_id,x.package_version,x.schema_version)
 where x.id=p_draft and x.owner_user_id=actor and s.status in ('draft','published') and r.is_active;
 if not found or d.package_id not in ('tpl_biostudio_v1','tpl_skillbridge_education_v1') then raise exception 'finance_v2_draft_not_owned_or_available' using errcode='42501';end if;
 select * into o from private.finance_v2_orders where account_id=actor and project_id=d.project_id and status='reserved';
 if found then
  select * into p from private.finance_v2_provider_orders where order_id=o.id;
  return jsonb_build_object('draft_id',d.id,'project_id',d.project_id,'package_id',d.package_id,'draft_revision',d.revision,'currency','INR','payment_enabled',private.finance_v2_pilot_allowed(actor) and not private.finance_v2_account_payment_review(actor),'block',null,'plans','[]'::jsonb,'order',private.finance_v2_order_view(o)||jsonb_build_object('provider_status',p.status,'can_cancel',p.order_id is null));
 end if;
 -- A different website's in-flight order is not this website's order.
 -- Keep the account-wide checkout fence, but do not replace the selected website's catalogue.
 if exists(select 1 from private.finance_v2_orders z where z.account_id=actor and z.project_id<>d.project_id and z.status='reserved') then block:='other_checkout';end if;
 -- The legacy guard is read-only except for its transaction-scoped account lock.
 -- Map only reviewed business blockers; never expose raw SQL/provider errors.
 begin
  perform private.finance_v2_assert_paid_intent(actor,d.project_id,null);
 exception when sqlstate '55000' then
  -- A genuine selected-site or account-wide legacy blocker takes precedence over an unrelated order.
  if sqlerrm in ('access_account_already_bound','commercial_account_already_bound_to_site') then block:='bound_elsewhere';
  elsif sqlerrm='commercial_existing_order_requires_resolution'
    and not exists(select 1 from private.site_test_payment_orders x where x.owner_user_id=actor and x.project_id=d.project_id and x.status in ('pending','requesting','provider_unknown','created'))
    and not exists(select 1 from private.site_test_payment_upgrade_orders x where x.owner_user_id=actor and x.project_id=d.project_id and x.status in ('reserved','provider_unknown','created'))
    and not exists(select 1 from private.site_publishing_orders x where x.owner_user_id=actor and x.project_id=d.project_id and x.status in ('pending','requesting','provider_unknown','created'))
  then block:='other_checkout';
  else block:='legacy_order_review';end if;
 end;
 select * into b from public.site_billing_accounts where project_id=d.project_id and owner_user_id=actor;
 state:=private.test_checkout_state(d.project_id,actor,clock_timestamp());
 if private.finance_v2_account_payment_review(actor) or not private.site_legal_public_access_allowed(d.project_id) then block:='site_review';end if;
 if block is null then
  if (state in ('active','renewal') and b.pricing_version is distinct from 'bmw-finance-v2-test' and not private.finance_v2_legacy_eligible(d.project_id,actor)) or state='complimentary' then block:='legacy_access_review';
  elsif state not in ('new','trial','active','renewal') or not private.site_legal_public_access_allowed(d.project_id) then block:='site_review';
  elsif not private.finance_v2_pilot_allowed(actor) then block:='checkout_closed';
  end if;
 end if;
 for v in select x.id,r.revision from private.finance_v2_plans x cross join lateral(select v0.revision,v0.enabled,v0.days from private.finance_v2_plan_revisions v0 where v0.plan_id=x.id order by revision desc limit 1) r where x.package_id=d.package_id and r.enabled order by r.days,x.id loop
  q:=private.finance_v2_price(actor,d.id,v.id,v.revision);
  if state not in ('active','renewal') or b.pricing_version='bmw-finance-v2-test' or q->>'price_reason'='regular' then choices:=choices||jsonb_build_array(q);end if;
 end loop;
 return jsonb_build_object('draft_id',d.id,'project_id',d.project_id,'package_id',d.package_id,'draft_revision',d.revision,'currency','INR','payment_enabled',block is null,'block',block,'plans',choices,'order',null);
end $function$;
-- Return only currently unresolved base-payment records belonging to this exact selected website.
-- Read only. Provider reconciliation remains in the existing authenticated edge function.
create function public.finance_v2_site_recovery_targets(p_draft uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); project uuid; targets jsonb;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select d.project_id into project from public.site_drafts d join public.site_projects p on p.id=d.project_id and p.owner_user_id=d.owner_user_id where d.id=p_draft and d.owner_user_id=actor and p.status in ('draft','published');
 if not found then raise exception 'finance_v2_draft_not_owned_or_available' using errcode='42501';end if;
 select coalesce(jsonb_agg(jsonb_build_object('order_id',x.id,'project_id',x.project_id,'action',x.action) order by x.created_at,x.id),'[]'::jsonb) into targets
 from (select o.id,o.project_id,o.created_at,case when o.status='pending' then 'cancel_unstarted' else 'verify' end as action from private.site_test_payment_orders o where o.owner_user_id=actor and o.project_id=project and (o.status in ('requesting','provider_unknown','created') or (o.status='pending' and o.provider_order_id is null and o.provider_payment_id is null and o.paid_at is null and o.checkout_verified_at is null and o.verification_status='pending' and o.replaced_by is null and not exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=o.id))) order by o.created_at,o.id limit 5) x;
 return jsonb_build_object('project_id',project,'targets',targets);
end $$;
revoke all on function public.finance_v2_site_recovery_targets(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_site_recovery_targets(uuid) to authenticated;
commit;
