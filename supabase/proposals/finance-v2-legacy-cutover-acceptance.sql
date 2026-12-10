create temp table fv2_state_checks(label text,ok boolean);
do $$declare owner_id uuid; d record; actor uuid; other uuid; plan uuid; s jsonb; q jsonb; o jsonb; stmt text; checks integer:=0; legacy_order uuid;
begin
 select id into strict owner_id from public.profiles where platform_role='owner';
 for d in select sd.* from public.site_drafts sd join public.site_projects p on p.id=sd.project_id and p.owner_user_id=sd.owner_user_id join auth.users u on u.id=sd.owner_user_id join public.site_package_releases pr on (pr.package_id,pr.package_version,pr.schema_version)=(sd.package_id,sd.package_version,sd.schema_version) where sd.package_id='tpl_biostudio_v1' and pr.is_active and p.status='draft' and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id) and private.test_checkout_state(p.id,u.id,clock_timestamp())='new' and private.site_legal_public_access_allowed(p.id) and private.site_legal_action_allowed(u.id,p.id,sd.id,sd.revision) order by sd.id loop
 begin perform private.commercial_test_assert_new_intent(d.owner_user_id,d.project_id,null);actor:=d.owner_user_id;exit;exception when sqlstate '55000' then null;end;
 end loop;
 if actor is null then raise exception 'no eligible fixture';end if;
 select id into strict other from auth.users where id<>actor and (banned_until is null or banned_until<=now()) and coalesce(raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=id) limit 1;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal2')::text,true);
 plan:=(public.finance_v2_owner_save_plan(null,0,'tpl_biostudio_v1','Test 45 days',45,30000,25000,1500,true,'Rollback test only')->>'id')::uuid;
 perform set_config('request.jwt.claim.sub',actor::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal1')::text,true);
 s:=public.finance_v2_publish_state(d.id);
 if s->>'payment_enabled'<>'false' or s->>'block'<>'checkout_closed' or jsonb_array_length(s->'plans')<>1 or s#>>'{plans,0,amount_minor}'<>'25000' then raise exception 'closed state mismatch %',s;end if;
 insert into fv2_state_checks values('single exact price list, checkout closed',true);
 update private.finance_v2_checkout_release set enabled=true,pilot_account_id=actor,pilot_until=clock_timestamp()+interval '1 hour',provider_ready=true,fulfillment_ready=true;
 if public.finance_v2_publish_state(d.id)->>'payment_enabled'<>'false' then raise exception 'cutover bypass';end if;
 insert into fv2_state_checks values('cutover required before payment',true);
 update private.finance_v2_checkout_release set cutover_ready=true;
 s:=public.finance_v2_publish_state(d.id);
 if s->>'payment_enabled'<>'true' then raise exception 'pilot mismatch';end if;
 insert into fv2_state_checks values('eligible pilot sees actionable plan',true);

 -- The pilot cutover blocks legacy initiation before any V2 reservation.
 foreach stmt in array array[
 'insert into private.site_test_payment_orders(owner_user_id,project_id,status) values($1,$2,''pending'')',
 'insert into private.site_test_payment_upgrade_orders(owner_user_id,project_id,status) values($1,$2,''reserved'')',
 'insert into private.site_publishing_orders(owner_user_id,project_id,status) values($1,$2,''pending'')',
 'insert into private.commercial_test_reservations(account_id,status) values($1,''reserved'')',
 'insert into private.commercial_test_upgrade_reservations(account_id,project_id) values($1,$2)'
 ] loop
 begin execute stmt using actor,d.project_id;raise exception 'legacy initiation accepted';exception when sqlstate '55000' then if sqlerrm<>'finance_v2_legacy_checkout_retired' then raise;end if;end;
 checks:=checks+1;
 end loop;
 if checks<>5 then raise exception 'incomplete retirement check';end if;
 insert into fv2_state_checks values('pilot blocks five legacy order and reservation insert paths',true);
 o:=public.finance_v2_reserve_order(d.id,plan,1,25000,d.revision,gen_random_uuid());
 -- Closing or expiring the pilot does not allow competing legacy initiation.
 update private.finance_v2_checkout_release set cutover_ready=false,pilot_until=clock_timestamp()-interval '1 second';
 checks:=0;
 foreach stmt in array array[
 'insert into private.site_test_payment_orders(owner_user_id,project_id,status) values($1,$2,''pending'')',
 'insert into private.site_test_payment_upgrade_orders(owner_user_id,project_id,status) values($1,$2,''reserved'')',
 'insert into private.site_publishing_orders(owner_user_id,project_id,status) values($1,$2,''pending'')',
 'insert into private.commercial_test_reservations(account_id,status) values($1,''reserved'')',
 'insert into private.commercial_test_upgrade_reservations(account_id,project_id) values($1,$2)',
 'insert into private.commercial_test_access_bindings(account_id,project_id) values($1,$2)',
 'insert into private.commercial_test_access_claims(account_id,project_id) values($1,$2)',
 'insert into private.site_account_trial_claims(owner_user_id,claimed_project_id) values($1,$2)'
 ] loop
 begin execute stmt using actor,d.project_id;raise exception 'competing intent accepted';exception when sqlstate '55000' then if sqlerrm<>'finance_v2_legacy_initiation_blocked' then raise;end if;end;
 checks:=checks+1;
 end loop;
 if checks<>8 then raise exception 'incomplete conflict check';end if;
 insert into fv2_state_checks values('eight competing legacy paths blocked after pilot expiry',true);
 if not public.finance_v2_cancel_unstarted((o->>'id')::uuid) then raise exception 'cancellation blocked';end if;
 insert into fv2_state_checks values('V2 unstarted cancellation remains available',true);
 update private.finance_v2_checkout_release set legacy_new_orders_retired=true;
 begin insert into private.site_test_payment_orders(owner_user_id,project_id,status) values(actor,d.project_id,'pending');raise exception 'global retirement bypass';exception when sqlstate '55000' then if sqlerrm<>'finance_v2_legacy_checkout_retired' then raise;end if;end;
 insert into fv2_state_checks values('global switch blocks legacy checkout after V2 cancellation',true);
 select id into strict legacy_order from private.site_test_payment_orders where status='created' order by id limit 1;
 update private.site_test_payment_orders set status=status where id=legacy_order;
 if not found then raise exception 'legacy recovery row missing';end if;
 insert into fv2_state_checks values('historical created order status update still permitted',true);
 if (select count(*) from pg_trigger t where not t.tgisinternal and t.tgfoid='private.finance_v2_guard_legacy_initiation()'::regprocedure)<>9 then raise exception 'guard coverage missing';end if;
 insert into fv2_state_checks values('nine legacy table triggers installed',true);
 if has_function_privilege('authenticated','private.finance_v2_guard_legacy_initiation()','EXECUTE') or has_function_privilege('anon','private.finance_v2_guard_legacy_initiation()','EXECUTE') then raise exception 'guard ACL';end if;
 insert into fv2_state_checks values('guard not exposed to API roles',true);
end $$;
select * from fv2_state_checks order by label;