-- Read-only owner diagnostic, called only by the authenticated Edge operator path.
create function public.finance_v2_legacy_readiness_anchor(p_account uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d record; a jsonb; picked jsonb; n integer:=0; plans integer; blocked boolean:=false;
begin
 if auth.jwt()->>'role' is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 if p_account is null or not exists(select 1 from auth.users u where u.id=p_account and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)) then return jsonb_build_object('status','account_unavailable');end if;
 perform pg_advisory_xact_lock(hashtextextended(p_account::text,0));
 if private.finance_v2_account_payment_review(p_account) then return jsonb_build_object('status','financial_review');end if;
 for d in select sd.* from public.site_drafts sd where sd.owner_user_id=p_account and sd.package_id in ('tpl_biostudio_v1','tpl_skillbridge_education_v1') loop
  a:=private.finance_v2_legacy_anchor(d.project_id,p_account,clock_timestamp());
  if a is null or a->>'source_kind'<>'fixed_purchase' or a->>'package_id' is distinct from d.package_id then continue;end if;
  begin
   perform private.commercial_test_assert_new_intent(p_account,d.project_id,null);
   if not private.site_legal_action_allowed(p_account,d.project_id,d.id,d.revision) then blocked:=true;continue;end if;
   n:=n+1;picked:=a;
  exception when sqlstate '55000' then blocked:=true;end;
 end loop;
 if n<>1 then return jsonb_build_object('status',case when blocked then 'existing_order_review' when n>1 then 'ambiguous_site' else 'historical_review' end);end if;
 select count(*) into plans from private.finance_v2_plans p cross join lateral(select r.enabled from private.finance_v2_plan_revisions r where r.plan_id=p.id order by r.revision desc limit 1) r where p.package_id=picked->>'package_id' and r.enabled;
 return jsonb_build_object('status','local_match','anchor',picked,'enabled_plans',plans);
end $$;
revoke all on function public.finance_v2_legacy_readiness_anchor(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_legacy_readiness_anchor(uuid) to service_role;
