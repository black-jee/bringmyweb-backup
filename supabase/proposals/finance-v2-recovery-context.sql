-- Safe same-order recovery context. No new provider POST is authorized here.
do $$begin if md5(pg_get_functiondef('public.finance_v2_payment_context(uuid)'::regprocedure)) is distinct from '6827754d2662944a2a21226bea514249' then raise exception 'finance_v2_context_baseline_changed';end if;end $$;
create or replace function public.finance_v2_payment_context(p_order uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); o private.finance_v2_orders%rowtype; s private.finance_v2_provider_orders%rowtype; can_resume boolean:=false;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select * into o from private.finance_v2_orders where id=p_order and account_id=actor;
 if not found then raise exception 'finance_v2_order_not_owned' using errcode='42501';end if;
 select * into s from private.finance_v2_provider_orders where order_id=p_order;
 if o.status='reserved' and s.status in ('created','requesting','provider_unknown') and private.finance_v2_pilot_allowed(actor) then
  begin
   perform private.commercial_test_assert_new_intent(actor,o.project_id,null);
   can_resume:=coalesce(private.site_preview_publishing_release_ready() and private.site_studio_schema_installation_ready()
    and private.site_legal_public_access_allowed(o.project_id)
    and private.site_legal_action_allowed(actor,o.project_id,o.draft_id,o.draft_revision)
    and exists(select 1 from public.site_drafts d join public.site_projects p on p.id=d.project_id and p.owner_user_id=d.owner_user_id
     join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(d.package_id,d.package_version,d.schema_version)
     where d.id=o.draft_id and d.project_id=o.project_id and d.owner_user_id=actor and d.package_id=o.package_id and d.revision=o.draft_revision and r.is_active and p.status in ('draft','published'))
    and (private.test_checkout_state(o.project_id,actor,clock_timestamp()) in ('new','trial') or
      (private.test_checkout_state(o.project_id,actor,clock_timestamp()) in ('active','renewal') and exists(select 1 from public.site_billing_accounts b where b.project_id=o.project_id and b.owner_user_id=actor and b.pricing_version='bmw-finance-v2-test'))),false);
  exception when sqlstate '55000' then can_resume:=false;
  end;
 end if;
 return jsonb_build_object('order_id',o.id,'status',coalesce(s.status,o.status),'provider_order_id',s.provider_order_id,'receipt',s.receipt,'amount_minor',o.amount_minor,'currency',o.currency,'payment_mode',o.payment_mode,'project_id',o.project_id,'duration_days',o.duration_days,'resume_allowed',can_resume);
end $$;
