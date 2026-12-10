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
 -- First reservation is cancelled before provider submission; attribution is reusable
 -- only because no capture exists.
 rate_row:=public.finance_v2_owner_save_affiliate_rate(partner,0,5000,true,clock_timestamp()+interval '2 days','Initial special rate');
 perform public.finance_v2_owner_save_affiliate_rate(partner,1,0,false,clock_timestamp(),'Disable special rate');
 r:=private.finance_v2_freeze_affiliate(ord,d.owner_user_id);
 if r->>'rate_bps'<>'2500' or r->>'override_revision_id' is not null then raise exception 'disabled fallback failed';end if;
 insert into fv2_affiliate_checks values('disabled latest revision falls back without reviving older rate',true);
 update private.finance_v2_orders set status='cancelled',cancelled_at=clock_timestamp() where id=ord;
 -- Historical expired revision fixture, inserted directly only for clock-independent test.
 insert into private.finance_v2_affiliate_rate_revisions(affiliate_id,revision,rate_bps,enabled,expires_at,reason,changed_by,created_at)
 values(partner,3,4000,true,clock_timestamp()-interval '1 second','Expired special rate',owner_id,clock_timestamp()-interval '2 days');
 insert into private.finance_v2_orders(account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps)
 values(d.owner_user_id,d.project_id,d.id,d.revision,d.package_id,plan,1,gen_random_uuid(),'Rollback affiliate evidence',8,20000,20000,'regular',2500) returning id into next_ord;
 r:=private.finance_v2_freeze_affiliate(next_ord,d.owner_user_id);
 if r->>'rate_bps'<>'2500' or r->>'override_revision_id' is not null then raise exception 'expired fallback failed';end if;
 insert into fv2_affiliate_checks values('expired latest override returns to plan rate',true);
 update private.finance_v2_orders set status='cancelled',cancelled_at=clock_timestamp() where id=next_ord;
 perform public.finance_v2_owner_save_affiliate_rate(partner,3,0,true,clock_timestamp()+interval '2 days','Temporary zero rate');
 insert into private.finance_v2_orders(account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps)
 values(d.owner_user_id,d.project_id,d.id,d.revision,d.package_id,plan,1,gen_random_uuid(),'Rollback affiliate evidence',8,20000,20000,'regular',2500) returning id into next_ord;
 r:=private.finance_v2_freeze_affiliate(next_ord,d.owner_user_id);
 if r->>'rate_bps'<>'0' or r->>'eligibility'<>'direct' or r->>'affiliate_id' is not null then raise exception 'zero override credited';end if;
 insert into fv2_affiliate_checks values('zero override suppresses commission',true);
 update private.finance_v2_orders set status='cancelled',cancelled_at=clock_timestamp() where id=next_ord;
 perform public.finance_v2_owner_save_affiliate_rate(partner,4,5000,true,clock_timestamp()+interval '2 days','Renew special rate');
 insert into private.finance_v2_orders(account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps)
 values(d.owner_user_id,d.project_id,d.id,d.revision,d.package_id,plan,1,gen_random_uuid(),'Rollback affiliate evidence',8,20000,20000,'regular',0) returning id into next_ord;
 r:=private.finance_v2_freeze_affiliate(next_ord,d.owner_user_id);
 if r->>'rate_bps'<>'5000' or r->>'eligibility'<>'referred' or r->>'override_revision_id' is null then raise exception 'personal rate did not override zero baseline';end if;
 insert into fv2_affiliate_checks values('personal rate may override zero baseline before capture',true);
 if exists(select 1 from private.finance_v2_first_acquisitions) or exists(select 1 from private.finance_v2_affiliate_candidates) then raise exception 'unpaid commission';end if;
 insert into fv2_affiliate_checks values('cancelled unpaid orders do not consume acquisition',true);
end $$;
select * from fv2_affiliate_checks order by label;
