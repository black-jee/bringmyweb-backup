create temp table fv2_global_checks(label text primary key,passed boolean);
do $$declare owner_id uuid; d record; plan uuid; q jsonb; ord uuid; seen uuid[]:=array[]::uuid[]; candidate record; chosen boolean; i integer; begin
 select id into strict owner_id from public.profiles where platform_role='owner';
 if exists(select 1 from private.finance_v2_checkout_release where global_customer_checkout or enabled) then raise exception 'not closed';end if;
 insert into fv2_global_checks values('global checkout closed on installation',true);
 begin update private.finance_v2_checkout_release set global_customer_checkout=true;raise exception 'unsafe cutover accepted';exception when check_violation then null;end;
 insert into fv2_global_checks values('global audience requires verified cutover and old paid lane retirement',true);
 update private.finance_v2_checkout_release set global_customer_checkout=true,legacy_new_orders_retired=true,provider_ready=true,fulfillment_ready=true,cutover_ready=true,enabled=true where singleton;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal2')::text,true);
 plan:=(public.finance_v2_owner_save_plan(null,0,'tpl_biostudio_v1','Rollback global eligibility',13,23400,null,1000,true,'Rollback global checkout test only')->>'id')::uuid;
 for i in 1..2 loop
  chosen:=false;
  for candidate in select sd.* from public.site_drafts sd join auth.users u on u.id=sd.owner_user_id where sd.package_id='tpl_biostudio_v1' and not(sd.owner_user_id=any(seen)) and u.email_confirmed_at is not null and private.test_checkout_state(sd.project_id,sd.owner_user_id,clock_timestamp())='new' and private.site_legal_action_allowed(sd.owner_user_id,sd.project_id,sd.id,sd.revision) order by sd.id loop
   begin perform private.commercial_test_assert_new_intent(candidate.owner_user_id,candidate.project_id,null);if private.finance_v2_account_payment_review(candidate.owner_user_id) then continue;end if;d:=candidate;chosen:=true;exit;exception when sqlstate '55000' then null;end;
  end loop;
  if not chosen then raise exception 'no eligible independent fixture';end if;
  seen:=array_append(seen,d.owner_user_id);
  perform set_config('request.jwt.claim.sub',d.owner_user_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',d.owner_user_id,'role','authenticated','aal','aal1')::text,true);
  q:=public.finance_v2_publish_state(d.id);
  if q->>'payment_enabled'<>'true' or not exists(select 1 from jsonb_array_elements(q->'plans') x where x->>'plan_id'=plan::text and (x->>'amount_minor')::int=23400) then raise exception 'global catalogue unavailable: %',q->>'block';end if;
  ord:=(public.finance_v2_reserve_order(d.id,plan,1,23400,d.revision,gen_random_uuid())->>'id')::uuid;
  if not exists(select 1 from private.finance_v2_orders where id=ord and account_id=d.owner_user_id and package_id='tpl_biostudio_v1' and amount_minor=23400) then raise exception 'reservation mismatch';end if;
  insert into fv2_global_checks values('customer '||i||': independently eligible, same dashboard plan and price',true);
 end loop;
 if cardinality(seen)<>2 or private.finance_v2_pilot_allowed(null) or private.finance_v2_pilot_allowed(gen_random_uuid()) then raise exception 'audience identity bypass';end if;
 insert into fv2_global_checks values('two distinct customers without pilot registration; unknown identity denied',true);
 update private.finance_v2_checkout_release set enabled=false where singleton;
 if private.finance_v2_pilot_allowed(seen[1]) or private.finance_v2_pilot_allowed(seen[2]) then raise exception 'global stop failed';end if;
 insert into fv2_global_checks values('global stop immediately blocks new checkout for both customers',true);
 if not (select legacy_new_orders_retired from private.finance_v2_checkout_release where singleton) then raise exception 'legacy reopened';end if;
 insert into fv2_global_checks values('global stop does not resurrect legacy paid checkout',true);
end $$;
select * from fv2_global_checks order by label;