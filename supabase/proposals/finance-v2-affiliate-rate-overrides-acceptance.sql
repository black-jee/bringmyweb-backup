-- Synthetic referral and capture; explicit rollback only. No commission or payout is issued.
create temp table fv2_affiliate_checks(label text primary key,passed boolean not null);
do $$declare d record; owner_id uuid; partner uuid; plan uuid; ord uuid; next_ord uuid; r jsonb; rate_row jsonb; at_time timestamptz; begin
 select sd.id,sd.revision,sd.project_id,sd.owner_user_id,sd.package_id into strict d from public.site_drafts sd join public.site_projects p on p.id=sd.project_id and p.owner_user_id=sd.owner_user_id
 where sd.package_id='tpl_biostudio_v1' and p.status='draft' and private.test_checkout_state(p.id,p.owner_user_id,clock_timestamp())='new'
 and not private.finance_v2_prior_acquisition(sd.owner_user_id,null) and not exists(select 1 from private.bmw_affiliate_attributions a where a.referred_user_id=sd.owner_user_id) order by sd.id limit 1;
 select a.id into strict partner from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id where a.status='active' and a.owner_user_id<>d.owner_user_id and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=a.owner_user_id) order by a.id limit 1;
 select id into strict owner_id from public.profiles where platform_role='owner';
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal2')::text,true);
 plan:=(public.finance_v2_owner_save_plan(null,0,d.package_id,'Rollback affiliate evidence',8,20000,null,2500,true,'Rollback acceptance only')->>'id')::uuid;
 insert into private.bmw_affiliate_attributions(referred_user_id,affiliate_id,attributed_at,expires_at) values(d.owner_user_id,partner,clock_timestamp()-interval '1 hour',clock_timestamp()+interval '1 day');
 insert into private.finance_v2_orders(account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps)
 values(d.owner_user_id,d.project_id,d.id,d.revision,d.package_id,plan,1,gen_random_uuid(),'Rollback affiliate evidence',8,20000,20000,'regular',2500) returning id into ord;
 rate_row:=public.finance_v2_owner_save_affiliate_rate(partner,0,5000,true,clock_timestamp()+interval '2 days','Rollback special rate');
 if rate_row->>'revision'<>'1' or rate_row->>'rate_bps'<>'5000' then raise exception 'owner rate write failed';end if;
 begin perform public.finance_v2_owner_save_affiliate_rate(partner,0,4000,true,clock_timestamp()+interval '2 days','Stale override');raise exception 'stale revision accepted';exception when serialization_failure then null;end;
 begin perform public.finance_v2_owner_save_affiliate_rate(partner,1,5001,true,clock_timestamp()+interval '2 days','Excess override');raise exception 'excess rate accepted';exception when invalid_parameter_value then null;end;
 begin perform public.finance_v2_owner_save_affiliate_rate(partner,1,4000,true,clock_timestamp()-interval '1 second','Expired override');raise exception 'expired rate accepted';exception when invalid_parameter_value then null;end;
 insert into fv2_affiliate_checks values('owner rate revision limit and expiry validated',true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal1')::text,true);
 begin perform public.finance_v2_owner_save_affiliate_rate(partner,1,4000,true,clock_timestamp()+interval '2 days','No MFA override');raise exception 'no MFA accepted';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',d.owner_user_id,'role','authenticated','aal','aal2')::text,true);perform set_config('request.jwt.claim.sub',d.owner_user_id::text,true);
 begin perform public.finance_v2_owner_affiliate_rates(50,0);raise exception 'nonowner read';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal2')::text,true);
 if not exists(select 1 from jsonb_array_elements(public.finance_v2_owner_affiliate_rates(100,0)) j where j->>'affiliate_id'=partner::text and j->>'rate_bps'='5000' and j->>'active_override'='true') then raise exception 'owner read missing rate';end if;
 insert into fv2_affiliate_checks values('owner-only MFA controls and directory',true);
 r:=private.finance_v2_freeze_affiliate(ord,d.owner_user_id);
 if r->>'eligibility'<>'referred' or r->>'affiliate_id' is distinct from partner::text or r->>'rate_bps'<>'5000' then raise exception 'referral not frozen';end if;
 if r->>'override_revision_id' is distinct from rate_row->>'id' then raise exception 'override lineage missing';end if;
 perform public.finance_v2_owner_save_affiliate_rate(partner,1,0,false,clock_timestamp(),'Disable special rate');
 if private.finance_v2_freeze_affiliate(ord,d.owner_user_id) is distinct from r then raise exception 'nonidempotent snapshot';end if;
 insert into fv2_affiliate_checks values('referral and rate frozen once',true);
 begin perform private.finance_v2_freeze_affiliate(ord,gen_random_uuid());raise exception 'cross account accepted';exception when insufficient_privilege then null;end;
 insert into fv2_affiliate_checks values('wrong account rejected',true);
 begin perform private.finance_v2_record_first_acquisition(ord);raise exception 'unpaid acquisition accepted';exception when no_data_found then null;end;
 insert into fv2_affiliate_checks values('reservation alone cannot earn commission',true);
 insert into private.finance_v2_provider_orders(order_id,receipt,status,provider_order_id) values(ord,'fv2_'||replace(ord::text,'-',''),'created','order_fv2_affiliate_fixture');
 perform set_config('request.jwt.claims',jsonb_build_object('role','service_role')::text,true);
 perform public.finance_v2_record_capture(ord,'order_fv2_affiliate_fixture','pay_fv2_affiliate_fixture',20000,'INR',clock_timestamp(),repeat('c',64));
 r:=private.finance_v2_record_first_acquisition(ord);
 if r->>'recorded'<>'true' or r->>'payable'<>'false' or r->>'duplicate'<>'false' then raise exception 'capture acquisition incorrect';end if;
 if not exists(select 1 from private.finance_v2_affiliate_candidates where order_id=ord and affiliate_id=partner and gross_candidate_minor=10000 and candidate_status='fulfillment_pending' and not payable) then raise exception 'gross candidate incorrect';end if;
 insert into fv2_affiliate_checks values('verified capture records nonpayable gross candidate',true);
 if private.finance_v2_record_first_acquisition(ord)->>'duplicate'<>'true' then raise exception 'capture replay not idempotent';end if;
 insert into fv2_affiliate_checks values('capture replay consumes acquisition once',true);
 perform private.finance_v2_record_processed_refund(ord,'rfnd_fv2_affiliate_fixture','pay_fv2_affiliate_fixture',1000,'INR',clock_timestamp(),repeat('d',64));
 if not exists(select 1 from private.finance_v2_affiliate_candidates where order_id=ord and candidate_status='financial_review' and not payable) then raise exception 'refund candidate hold missing';end if;
 insert into fv2_affiliate_checks values('refund moves candidate to review without payout',true);
 -- Fixture-only state transition to permit testing a later reservation;
 -- this is not a settlement or a publishing test.
 update private.finance_v2_orders set status='fulfilled' where id=ord;
 insert into private.finance_v2_orders(account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps)
 values(d.owner_user_id,d.project_id,d.id,d.revision,d.package_id,plan,1,gen_random_uuid(),'Rollback affiliate evidence',8,20000,20000,'regular',2500) returning id into next_ord;
 r:=private.finance_v2_freeze_affiliate(next_ord,d.owner_user_id);
 if r->>'eligibility'<>'prior_purchase' or r->>'affiliate_id' is not null or r->>'rate_bps'<>'0' then raise exception 'repeat reward';end if;
 insert into private.finance_v2_provider_orders(order_id,receipt,status,provider_order_id) values(next_ord,'fv2_'||replace(next_ord::text,'-',''),'created','order_fv2_affiliate_repeat');
 perform public.finance_v2_record_capture(next_ord,'order_fv2_affiliate_repeat','pay_fv2_affiliate_repeat',20000,'INR',clock_timestamp(),repeat('e',64));
 r:=private.finance_v2_record_first_acquisition(next_ord);
 if r->>'prior_purchase'<>'true' or exists(select 1 from private.finance_v2_affiliate_candidates where order_id=next_ord) or (select count(*) from private.finance_v2_first_acquisitions where account_id=d.owner_user_id)<>1 then raise exception 'repeat acquisition credited';end if;
 insert into fv2_affiliate_checks values('repeat purchase does not generate another commission',true);
 begin update private.finance_v2_affiliate_snapshots set rate_bps=5000 where order_id=ord;raise exception 'mutable attribution';exception when check_violation then null;end;
 if has_function_privilege('authenticated','private.finance_v2_freeze_affiliate(uuid,uuid)','EXECUTE') or has_table_privilege('service_role','private.finance_v2_first_acquisitions','INSERT') or has_table_privilege('anon','private.finance_v2_affiliate_candidates','SELECT') then raise exception 'affiliate ACL failure';end if;
 insert into fv2_affiliate_checks values('immutable evidence and private permissions',true);
 if exists(select 1 from private.bmw_test_affiliate_earnings where order_id in (ord,next_ord)) or exists(select 1 from private.bmw_affiliate_commissions where provider_payment_id in ('pay_fv2_affiliate_fixture','pay_fv2_affiliate_repeat')) then raise exception 'legacy affiliate credit';end if;
 insert into fv2_affiliate_checks values('no legacy earning or payout mutation',true);
end $$;
select * from fv2_affiliate_checks order by label;

