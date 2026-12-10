create temp table renewal_entry_checks(label text,passed boolean);
do $$declare d record; candidate record; chosen boolean:=false; own uuid; plan uuid; ord uuid; a jsonb; q jsonb;begin
 for candidate in select sd.id,sd.revision,sd.project_id,sd.owner_user_id,sd.package_id from public.site_drafts sd where sd.package_id='tpl_biostudio_v1' and private.finance_v2_legacy_anchor(sd.project_id,sd.owner_user_id,clock_timestamp())->>'source_kind'='fixed_purchase' and private.site_legal_action_allowed(sd.owner_user_id,sd.project_id,sd.id,sd.revision) order by sd.id loop
  begin perform private.commercial_test_assert_new_intent(candidate.owner_user_id,candidate.project_id,null);
   if private.finance_v2_account_payment_review(candidate.owner_user_id) then continue;end if;
   d:=candidate;chosen:=true;exit;
  exception when sqlstate '55000' then null;end;
 end loop;
 if not chosen then raise exception 'no eligible historical fixture';end if;
 select id into strict own from public.profiles where platform_role='owner';
 perform set_config('request.jwt.claim.sub',own::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',own,'role','authenticated','aal','aal2')::text,true);
 plan:=(public.finance_v2_owner_save_plan(null,0,d.package_id,'Rollback renewal integration',8,20000,null,1500,true,'Rollback renewal integration test')->>'id')::uuid;
 perform set_config('request.jwt.claim.sub',d.owner_user_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',d.owner_user_id,'role','authenticated','aal','aal1')::text,true);
 if public.finance_v2_publish_state(d.id)->>'block'<>'legacy_access_review' then raise exception 'closed renewal gate mismatch';end if;
 insert into renewal_entry_checks values('legacy renewal closed by default',true);
 update private.finance_v2_checkout_release set legacy_renewal_ready=true,enabled=true,provider_ready=true,fulfillment_ready=true,cutover_ready=true,pilot_account_id=d.owner_user_id,pilot_until=clock_timestamp()+interval '1 hour' where singleton;
 q:=public.finance_v2_publish_state(d.id);
 if q->>'payment_enabled'<>'true' then raise exception 'eligible state mismatch: %',q->>'block';end if;
 ord:=(public.finance_v2_reserve_order(d.id,plan,1,20000,d.revision,gen_random_uuid())->>'id')::uuid;
 if not exists(select 1 from private.finance_v2_legacy_bindings where order_id=ord) then raise exception 'missing binding';end if;
 insert into renewal_entry_checks values('exact customer legacy draft reserves immutable renewal binding',true);
 perform set_config('request.jwt.claims',jsonb_build_object('role','service_role')::text,true);
 begin perform public.finance_v2_claim_provider(ord,d.owner_user_id);raise exception 'unverified legacy claim bypass';exception when sqlstate '55000' then if sqlerrm<>'finance_v2_legacy_provider_verification_required' then raise;end if;end;
 a:=public.finance_v2_legacy_provider_anchor(ord,d.owner_user_id)->'anchor';
 perform public.finance_v2_legacy_provider_observe(ord,d.owner_user_id,(a->>'source_order_id')::uuid,a->>'provider_order_id',a->>'provider_payment_id',(a->>'provider_amount_minor')::integer,'INR',repeat('a',64));
 if public.finance_v2_claim_provider(ord,d.owner_user_id)->>'claimed'<>'true' then raise exception 'verified provider claim failed';end if;
 insert into renewal_entry_checks values('provider order claim requires fresh exact historical verification',true);
 perform set_config('request.jwt.claim.sub',d.owner_user_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',d.owner_user_id,'role','authenticated','aal','aal1')::text,true);
 if public.finance_v2_payment_context(ord)->>'resume_allowed'<>'true' then raise exception 'legacy resume blocked';end if;
 update private.finance_v2_checkout_release set legacy_renewal_ready=false where singleton;
 if public.finance_v2_payment_context(ord)->>'resume_allowed'<>'false' then raise exception 'closed legacy resume allowed';end if;
 insert into renewal_entry_checks values('same-order resume requires current renewal eligibility',true);

 if has_function_privilege('authenticated','public.finance_v2_legacy_provider_anchor(uuid,uuid)','EXECUTE') or has_function_privilege('authenticated','public.finance_v2_legacy_provider_observe(uuid,uuid,uuid,text,text,integer,text,text)','EXECUTE') then raise exception 'legacy proof RPC exposed';end if;
 insert into renewal_entry_checks values('historical proof RPCs service-only',true);
end $$;
select * from renewal_entry_checks;