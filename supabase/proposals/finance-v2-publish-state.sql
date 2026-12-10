-- Single customer-facing read model. All release switches remain closed.
-- This does not create a reservation, initiate a provider request or grant access.
alter table private.finance_v2_checkout_release add column cutover_ready boolean not null default false;
create or replace function private.finance_v2_pilot_allowed(p_actor uuid) returns boolean
language sql security definer set search_path='' as $$
 select coalesce((select enabled and provider_ready and fulfillment_ready and cutover_ready and pilot_account_id=p_actor and pilot_until>clock_timestamp() from private.finance_v2_checkout_release where singleton),false)
$$;
create function public.finance_v2_publish_state(p_draft uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); d public.site_drafts%rowtype; o private.finance_v2_orders%rowtype; p private.finance_v2_provider_orders%rowtype; b public.site_billing_accounts%rowtype; v record; choices jsonb:='[]'::jsonb; state text; block text; q jsonb;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select x.* into d from public.site_drafts x join public.site_projects s on s.id=x.project_id and s.owner_user_id=x.owner_user_id
 join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(x.package_id,x.package_version,x.schema_version)
 where x.id=p_draft and x.owner_user_id=actor and s.status in ('draft','published') and r.is_active;
 if not found or d.package_id not in ('tpl_biostudio_v1','tpl_skillbridge_education_v1') then raise exception 'finance_v2_draft_not_owned_or_available' using errcode='42501';end if;
 select * into o from private.finance_v2_orders where account_id=actor and status='reserved';
 if found then
  select * into p from private.finance_v2_provider_orders where order_id=o.id;
  return jsonb_build_object('draft_id',d.id,'project_id',d.project_id,'package_id',d.package_id,'draft_revision',d.revision,'currency','INR','payment_enabled',private.finance_v2_pilot_allowed(actor),'block',null,'plans','[]'::jsonb,'order',private.finance_v2_order_view(o)||jsonb_build_object('provider_status',p.status,'can_cancel',p.order_id is null));
 end if;
 -- The legacy guard is read-only except for its transaction-scoped account lock.
 -- Map only reviewed business blockers; never expose raw SQL/provider errors.
 begin
  perform private.commercial_test_assert_new_intent(actor,d.project_id,null);
 exception when sqlstate '55000' then
  block:=case when sqlerrm in ('access_account_already_bound','commercial_account_already_bound_to_site') then 'bound_elsewhere' else 'legacy_order_review' end;
 end;
 select * into b from public.site_billing_accounts where project_id=d.project_id and owner_user_id=actor;
 state:=private.test_checkout_state(d.project_id,actor,clock_timestamp());
 if block is null then
  if state in ('active','renewal') and b.pricing_version is distinct from 'bmw-finance-v2-test' or state='complimentary' then block:='legacy_access_review';
  elsif state not in ('new','trial','active','renewal') or not private.site_legal_public_access_allowed(d.project_id) then block:='site_review';
  elsif not private.finance_v2_pilot_allowed(actor) then block:='checkout_closed';
  end if;
 end if;
 for v in select x.id,r.revision from private.finance_v2_plans x cross join lateral(select v0.revision,v0.enabled,v0.days from private.finance_v2_plan_revisions v0 where v0.plan_id=x.id order by revision desc limit 1) r where x.package_id=d.package_id and r.enabled order by r.days,x.id loop
  q:=private.finance_v2_price(actor,d.id,v.id,v.revision);
  choices:=choices||jsonb_build_array(q);
 end loop;
 return jsonb_build_object('draft_id',d.id,'project_id',d.project_id,'package_id',d.package_id,'draft_revision',d.revision,'currency','INR','payment_enabled',block is null,'block',block,'plans',choices,'order',null);
end $$;
revoke all on function public.finance_v2_publish_state(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_publish_state(uuid) to authenticated;
