create temp table finance_v2_fixture(actor uuid,project uuid,draft uuid,draft_revision bigint,plan uuid,second_plan uuid,order1 uuid,order2 uuid);
create temp table finance_v2_order_checks(label text primary key,ok boolean);
do $$declare owner_id uuid; candidate record; d record; actor uuid; outsider uuid; chosen boolean:=false; plan uuid; second_plan uuid; wrong_plan uuid; req uuid:=gen_random_uuid(); q jsonb; o jsonb; replay jsonb; amount integer; changed jsonb; second jsonb; claim jsonb; cap jsonb; receipt text; ts timestamptz; pass uuid; ver uuid; ord uuid; email_key text; pass_before text;
begin
 select id into strict owner_id from public.profiles where platform_role='owner';
 for candidate in select sd.id,sd.owner_user_id,sd.project_id,sd.package_id,sd.revision from public.site_drafts sd join public.site_projects p on p.id=sd.project_id and p.owner_user_id=sd.owner_user_id join auth.users u on u.id=sd.owner_user_id join public.site_package_releases pr on (pr.package_id,pr.package_version,pr.schema_version)=(sd.package_id,sd.package_version,sd.schema_version) where sd.package_id='tpl_biostudio_v1' and pr.is_active and p.status='draft' and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id) and private.test_checkout_state(p.id,u.id,clock_timestamp())='new' and private.site_legal_public_access_allowed(p.id) and private.site_legal_action_allowed(u.id,p.id,sd.id,sd.revision) order by sd.id loop
  begin perform private.commercial_test_assert_new_intent(candidate.owner_user_id,candidate.project_id,null);d:=candidate;chosen:=true;exit;exception when sqlstate '55000' then null;end;
 end loop;
 if not chosen then raise exception 'no eligible rehearsal draft';end if;
 actor:=d.owner_user_id;
 select u.id into strict outsider from auth.users u where u.id<>actor and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id) order by u.id limit 1;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal2')::text,true);
 plan:=(public.finance_v2_owner_save_plan(null,0,'tpl_biostudio_v1','45 day acceptance',45,30000,25000,1500,true,'Rollback test only')->>'id')::uuid;
 second_plan:=(public.finance_v2_owner_save_plan(null,0,'tpl_biostudio_v1','60 day acceptance',60,35000,null,1500,true,'Rollback test only')->>'id')::uuid;
 wrong_plan:=(public.finance_v2_owner_save_plan(null,0,'tpl_skillbridge_education_v1','45 day acceptance',45,30000,null,1500,true,'Rollback test only')->>'id')::uuid;

 -- Backdated synthetic grant. No customer access or payment survives rollback.
 select lower(btrim(email)) into strict email_key from auth.users where id=actor and email_confirmed_at is not null;
 ts:=clock_timestamp()-interval '3 hours';
 insert into private.commercial_test_access_passes(recipient_email,allowed_package,duration_hours,claim_by,reason,created_by,created_at)
 values(email_key,d.package_id,1,ts+interval '1 hour','Rollback historical pass',owner_id,ts-interval '1 hour') returning id into pass;
 insert into private.commercial_test_access_bindings(account_id,project_id,package_id,bound_at) values(actor,d.project_id,d.package_id,ts);
 insert into private.commercial_test_access_claims(pass_id,account_id,project_id,package_id,claimed_at) values(pass,actor,d.project_id,d.package_id,ts);
 perform set_config('request.jwt.claim.sub',actor::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal1')::text,true);
 insert into public.site_versions(project_id,owner_user_id,version_number,package_id,package_version,schema_version,document)
 select project_id,owner_user_id,1,package_id,package_version,schema_version,document from public.site_drafts where id=d.id returning id into ver;
 insert into public.site_publications(project_id,owner_user_id,version_id,is_published,published_at,updated_at) values(d.project_id,actor,ver,false,ts,ts);
 insert into private.commercial_test_access_periods(pass_id,request_id,kind,starts_at,expires_at,duration_hours,recorded_by,recorded_at,reason)
 values(pass,pass,'activation',ts,ts+interval '1 hour',1,actor,ts,'Rollback historical activation');
 if private.test_checkout_state(d.project_id,actor,clock_timestamp())<>'complimentary' then raise exception 'synthetic pass state mismatch';end if;
 q:=private.finance_v2_expired_pass_anchor(d.project_id,actor,clock_timestamp());
 if q is null or q->>'pass_id' is distinct from pass::text or q->>'version_id' is distinct from ver::text then raise exception 'expired pass evidence missing';end if;
 insert into finance_v2_order_checks values('expired grant resolves exact original publication',true);
 if private.finance_v2_expired_pass_anchor(d.project_id,actor,ts+interval '30 minutes') is not null or private.finance_v2_expired_pass_anchor(d.project_id,outsider,clock_timestamp()) is not null or private.finance_v2_expired_pass_anchor(d.project_id,actor,null) is not null then raise exception 'invalid anchor accepted';end if;
 insert into finance_v2_order_checks values('active pass foreign actor and invalid timestamp denied',true);
 insert into private.finance_v2_orders(account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps)
 values(actor,d.project_id,d.id,d.revision,d.package_id,plan,1,req,'Rollback pass conversion',45,30000,30000,'regular',1500) returning id into ord;
 select md5(to_jsonb(t)::text) into pass_before from private.commercial_test_access_periods t where pass_id=pass;
 q:=private.finance_v2_bind_expired_pass(ord,actor);
 if q is distinct from private.finance_v2_bind_expired_pass(ord,actor) then raise exception 'binding replay changed';end if;
 insert into finance_v2_order_checks values('reservation freezes exact expired pass evidence',true);
 begin perform private.finance_v2_bind_expired_pass(ord,outsider);raise exception 'wrong actor bound';exception when insufficient_privilege then null;end;
 begin update private.finance_v2_pass_conversion_bindings set anchor='{}'::jsonb where order_id=ord;raise exception 'binding changed';exception when check_violation then null;end;
 insert into finance_v2_order_checks values('binding immutable and actor isolated',true);

 insert into private.finance_v2_provider_orders(order_id,receipt,status,provider_order_id) values(ord,'fv2_'||replace(ord::text,'-',''),'created','order_fv2_expired_pass_fixture');
 perform set_config('request.jwt.claims',jsonb_build_object('role','service_role')::text,true);
 perform public.finance_v2_record_capture(ord,'order_fv2_expired_pass_fixture','pay_fv2_expired_pass_fixture',30000,'INR',clock_timestamp(),repeat('a',64));
 update private.finance_v2_captures set recorded_at=statement_timestamp() where order_id=ord;
 begin perform public.finance_v2_fulfill(ord);raise exception 'closed settlement bypassed';exception when sqlstate '55000' then if sqlerrm<>'finance_v2_fulfillment_closed' then raise;end if;end;
 insert into finance_v2_order_checks values('closed release denies paid conversion',true);
 update private.finance_v2_checkout_release set fulfillment_ready=true;
 q:=public.finance_v2_fulfill(ord);
 if q->>'applied'<>'true' or not exists(select 1 from private.finance_v2_settlements s where s.order_id=ord and s.version_id=ver and s.starts_at=s.fulfilled_at and s.expires_at=s.starts_at+interval '1080 hours' and s.coverage_starts_at=s.starts_at) then raise exception 'paid conversion period incorrect';end if;
 if not exists(select 1 from public.site_publications p where p.project_id=d.project_id and p.version_id=ver and p.is_published) or not private.site_project_has_preview_entitlement(d.project_id) then raise exception 'publication changed or entitlement missing';end if;
 insert into finance_v2_order_checks values('exact paid validity starts at settlement on existing publication',true);
 if pass_before is distinct from (select md5(to_jsonb(t)::text) from private.commercial_test_access_periods t where pass_id=pass and kind='activation') or exists(select 1 from private.site_account_trial_claims where owner_user_id=actor) then raise exception 'pass or trial history changed';end if;
 insert into finance_v2_order_checks values('original complimentary grant and trial history preserved',true);
 if public.finance_v2_fulfill(ord)->>'applied'<>'false' or (select count(*) from private.finance_v2_settlements where order_id=ord)<>1 then raise exception 'duplicate paid conversion';end if;
 insert into finance_v2_order_checks values('conversion replay does not extend validity',true);
end $$;
select * from finance_v2_order_checks order by label;
