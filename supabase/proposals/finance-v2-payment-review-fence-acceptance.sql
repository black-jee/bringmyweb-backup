-- Synthetic captured payment only. Run after refund proposal within BEGIN/ROLLBACK.
create temp table fv2_refund_checks(label text primary key,passed boolean not null);
do $$declare d record; owner_id uuid; plan uuid; ord uuid; r jsonb; captured_at timestamptz:=clock_timestamp(); refund_at timestamptz; history_hash text;
begin
 select sd.id,sd.revision,sd.project_id,sd.owner_user_id,sd.package_id into strict d from public.site_drafts sd join public.site_projects p on p.id=sd.project_id and p.owner_user_id=sd.owner_user_id
 where sd.package_id='tpl_biostudio_v1' and p.status='draft' and private.test_checkout_state(p.id,p.owner_user_id,clock_timestamp())='new' order by sd.id limit 1;
 select id into strict owner_id from public.profiles where platform_role='owner';
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal2')::text,true);
 plan:=(public.finance_v2_owner_save_plan(null,0,d.package_id,'Rollback refund evidence',8,20000,null,1500,true,'Rollback acceptance only')->>'id')::uuid;
 insert into private.finance_v2_orders(account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps)
 values(d.owner_user_id,d.project_id,d.id,d.revision,d.package_id,plan,1,gen_random_uuid(),'Rollback refund evidence',8,20000,20000,'regular',1500) returning id into ord;
 insert into private.finance_v2_provider_orders(order_id,receipt,status,provider_order_id) values(ord,'fv2_'||replace(ord::text,'-',''),'created','order_fv2_refund_fixture');
 perform set_config('request.jwt.claims',jsonb_build_object('role','service_role')::text,true);
 perform public.finance_v2_record_capture(ord,'order_fv2_refund_fixture','pay_fv2_refund_fixture',20000,'INR',captured_at,repeat('c',64));
 refund_at:=clock_timestamp();
 if private.finance_v2_account_payment_review(d.owner_user_id) then raise exception 'unexpected review';end if;
 insert into fv2_refund_checks values('clean capture has no locally recorded review',true);
 r:=private.finance_v2_record_dispute(ord,'evt_lost','disp_fixture','pay_fv2_refund_fixture',12000,12000,'INR','lost','lost',refund_at,repeat('a',64));
 if r->>'review_required'<>'true' or r->>'duplicate'<>'false' or not private.finance_v2_account_payment_review(d.owner_user_id) then raise exception 'missing review fence';end if;
 insert into fv2_refund_checks values('dispute triggers account-level settlement review',true);
 r:=private.finance_v2_record_dispute(ord,'evt_lost','disp_fixture','pay_fv2_refund_fixture',12000,12000,'INR','lost','lost',refund_at,repeat('a',64));
 if r->>'duplicate'<>'true' or (select count(*) from private.finance_v2_dispute_events where order_id=ord)<>1 then raise exception 'duplicate event';end if;
 insert into fv2_refund_checks values('duplicate event idempotent',true);
 begin perform private.finance_v2_record_dispute(ord,'evt_lost','disp_fixture','pay_fv2_refund_fixture',11000,12000,'INR','lost','lost',refund_at,repeat('a',64));raise exception 'conflicting event accepted';exception when unique_violation then null;end;
 begin perform private.finance_v2_record_dispute(ord,'evt_bad','disp_fixture','pay_wrong',12000,0,'INR','created','open',refund_at,repeat('b',64));raise exception 'wrong payment';exception when check_violation then null;end;
 begin perform private.finance_v2_record_dispute(ord,'evt_bad','disp_fixture','pay_fv2_refund_fixture',20001,0,'INR','created','open',refund_at,repeat('b',64));raise exception 'over capture';exception when check_violation then null;end;
 begin perform private.finance_v2_record_dispute(ord,'evt_bad','disp_fixture','pay_fv2_refund_fixture',12000,20001,'INR','lost','lost',refund_at,repeat('b',64));raise exception 'excess deduction';exception when check_violation then null;end;
 begin perform private.finance_v2_record_dispute(ord,'evt_bad','disp_fixture','pay_fv2_refund_fixture',12000,0,'INR','created','won',refund_at,repeat('b',64));raise exception 'invalid lifecycle';exception when invalid_parameter_value then null;end;
 begin perform private.finance_v2_record_dispute(ord,'evt_bad','disp_fixture','pay_fv2_refund_fixture',12000,0,'INR','created','open',captured_at-interval '1 second',repeat('b',64));raise exception 'predates capture';exception when check_violation then null;end;
 insert into fv2_refund_checks values('conflicting identity amounts lifecycle and timestamps denied',true);
 perform private.finance_v2_record_dispute(ord,'evt_won','disp_fixture','pay_fv2_refund_fixture',12000,0,'INR','won','won',refund_at,repeat('b',64));
 perform private.finance_v2_record_dispute(ord,'evt_created','disp_fixture','pay_fv2_refund_fixture',12000,0,'INR','created','open',captured_at,repeat('c',64));
 if not private.finance_v2_account_payment_review(d.owner_user_id) or (select count(*) from private.finance_v2_dispute_events where order_id=ord)<>3 then raise exception 'out of order event cleared review';end if;
 insert into fv2_refund_checks values('out-of-order and won events cannot silently clear review',true);
 if (select refunded_minor from private.finance_v2_payment_review where order_id=ord)<>0 then raise exception 'dispute treated as refund';end if;
 perform private.finance_v2_record_processed_refund(ord,'rfnd_dispute_fixture','pay_fv2_refund_fixture',7000,'INR',refund_at,repeat('d',64));
 if not exists(select 1 from private.finance_v2_payment_review where order_id=ord and refunded_minor=7000 and remaining_minor=13000 and has_dispute_history and review_required) then raise exception 'refund dispute double count';end if;
 insert into fv2_refund_checks values('refund and dispute evidence remain separate',true);
 begin update private.finance_v2_dispute_events set deducted_minor=1 where event_id='evt_lost';raise exception 'mutable dispute';exception when check_violation then null;end;
 begin delete from private.finance_v2_dispute_events where event_id='evt_lost';raise exception 'deleted dispute';exception when check_violation then null;end;
 insert into fv2_refund_checks values('dispute evidence immutable',true);
 if has_function_privilege('authenticated','private.finance_v2_record_dispute(uuid,text,text,text,integer,integer,text,text,text,timestamptz,text)','EXECUTE') or has_function_privilege('service_role','private.finance_v2_record_dispute(uuid,text,text,text,integer,integer,text,text,text,timestamptz,text)','EXECUTE') or has_table_privilege('anon','private.finance_v2_dispute_events','SELECT') or has_table_privilege('authenticated','private.finance_v2_payment_review','SELECT') then raise exception 'dispute ACL failure';end if;
 insert into fv2_refund_checks values('dispute data denied to API roles',true);
 if exists(select 1 from private.finance_v2_settlements where order_id=ord) or private.site_project_has_preview_entitlement(d.project_id) then raise exception 'unexpected entitlement';end if;
 insert into fv2_refund_checks values('no publishing mutation',true);
 -- Existing capture evidence stays intact while financial settlement is denied.
 update private.finance_v2_checkout_release set fulfillment_ready=true;
 begin perform public.finance_v2_fulfill(ord);raise exception 'dispute bypassed settlement';exception when sqlstate '55000' then if sqlerrm<>'finance_v2_payment_review_required' then raise;end if;end;
 insert into fv2_refund_checks values('captured order cannot settle during financial review',true);
 perform set_config('request.jwt.claim.sub',d.owner_user_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',d.owner_user_id,'role','authenticated','aal','aal1')::text,true);
 begin perform public.finance_v2_reserve_order(d.id,plan,1,20000,d.revision,gen_random_uuid());raise exception 'new payment bypassed review';exception when sqlstate '55000' then if sqlerrm<>'finance_v2_payment_review_required' then raise;end if;end;
 insert into fv2_refund_checks values('new reservation denied during financial review',true);
 r:=public.finance_v2_publish_state(d.id);
 if r->>'payment_enabled'<>'false' or r->'order'->>'id' is distinct from ord::text then raise exception 'read model loses recoverable order or permits payment';end if;
 r:=public.finance_v2_payment_context(ord);
 if r->>'resume_allowed'<>'false' or r->>'status'<>'captured' then raise exception 'recovery context incorrect';end if;
 insert into fv2_refund_checks values('checkout disabled but saved capture remains visible for recovery',true);
 if (select count(*) from private.finance_v2_captures where order_id=ord)<>1 or exists(select 1 from private.finance_v2_settlements where order_id=ord) then raise exception 'capture lost or settlement created';end if;
 insert into fv2_refund_checks values('captured evidence remains preserved after blocked fulfillment',true);
end $$;
select * from fv2_refund_checks order by label;

