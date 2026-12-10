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
 if private.finance_v2_account_payment_review(d.owner_user_id) then raise exception 'unexpected prior hold';end if;
 if not public.finance_v2_record_provider_review(ord,'pay_fv2_refund_fixture','refund_status_unconfirmed',repeat('d',64)) then raise exception 'hold not recorded';end if;
 perform public.finance_v2_record_provider_review(ord,'pay_fv2_refund_fixture','refund_status_unconfirmed',repeat('d',64));
 if not private.finance_v2_account_payment_review(d.owner_user_id) or (select count(*) from private.finance_v2_provider_review_observations where order_id=ord)<>1 then raise exception 'review hold or idempotency failed';end if;
 begin perform public.finance_v2_record_provider_review(ord,'pay_wrong','refund_reported',repeat('d',64));raise exception 'wrong payment accepted';exception when check_violation then null;end;
 insert into fv2_refund_checks values('provider uncertainty creates persistent idempotent account hold',true);
 if has_function_privilege('authenticated','public.finance_v2_record_provider_review(uuid,text,text,text)','EXECUTE') or has_function_privilege('anon','public.finance_v2_ingest_processed_refund(uuid,text,text,text,integer,integer,text,timestamptz,text)','EXECUTE') then raise exception 'public ingestion privilege';end if;
 insert into fv2_refund_checks values('public wrappers service-only',true);
 begin perform public.finance_v2_ingest_processed_refund(ord,'rfnd_fixture_wrong','pay_fv2_refund_fixture','order_wrong',7000,20000,'INR',refund_at,repeat('a',64));raise exception 'wrong provider accepted';exception when check_violation then null;end;
 insert into fv2_refund_checks values('refund wrapper rejects wrong provider identity',true);

 select md5(to_jsonb(c)::text) into history_hash from private.finance_v2_captures c where c.order_id=ord;
 if (select review_status from private.finance_v2_refund_totals where order_id=ord)<>'no_recorded_refund' then raise exception 'zero-refund state incorrect';end if;
 insert into fv2_refund_checks values('zero recorded refund explicitly not proof of provider state',true);
 r:=public.finance_v2_ingest_processed_refund(ord,'rfnd_fixture_one','pay_fv2_refund_fixture','order_fv2_refund_fixture',7000,20000,'INR',refund_at,repeat('a',64));
 if r->>'recorded'<>'true' or r->>'duplicate'<>'false' or r->>'refunded_minor'<>'7000' or r->>'remaining_minor'<>'13000' then raise exception 'partial refund arithmetic';end if;
 if (select review_status from private.finance_v2_refund_totals where order_id=ord)<>'partially_refunded_review' then raise exception 'partial state';end if;
 insert into fv2_refund_checks values('partial refund balance exact',true);
 r:=public.finance_v2_ingest_processed_refund(ord,'rfnd_fixture_one','pay_fv2_refund_fixture','order_fv2_refund_fixture',7000,20000,'INR',refund_at,repeat('a',64));
 if r->>'duplicate'<>'true' or r->>'remaining_minor'<>'13000' then raise exception 'refund replay mismatch';end if;
 insert into fv2_refund_checks values('duplicate refund idempotent',true);
 begin perform private.finance_v2_record_processed_refund(ord,'rfnd_fixture_one','pay_fv2_refund_fixture',7001,'INR',refund_at,repeat('a',64));raise exception 'conflicting replay accepted';exception when unique_violation then null;end;
 begin perform private.finance_v2_record_processed_refund(ord,'rfnd_fixture_two','pay_wrong',13000,'INR',refund_at,repeat('b',64));raise exception 'wrong payment accepted';exception when check_violation then null;end;
 begin perform private.finance_v2_record_processed_refund(ord,'rfnd_fixture_two','pay_fv2_refund_fixture',13000,'USD',refund_at,repeat('b',64));raise exception 'wrong currency accepted';exception when check_violation then null;end;
 begin perform private.finance_v2_record_processed_refund(ord,'rfnd_fixture_two','pay_fv2_refund_fixture',13000,'INR',captured_at-interval '1 second',repeat('b',64));raise exception 'refund predates capture';exception when check_violation then null;end;
 insert into fv2_refund_checks values('conflicting refund identity amount currency and time rejected',true);
 begin perform private.finance_v2_record_processed_refund(ord,'rfnd_fixture_two','pay_fv2_refund_fixture',13001,'INR',refund_at,repeat('b',64));raise exception 'over-refund accepted';exception when check_violation then null;end;
 insert into fv2_refund_checks values('cumulative over-refund denied',true);
 r:=private.finance_v2_record_processed_refund(ord,'rfnd_fixture_two','pay_fv2_refund_fixture',13000,'INR',refund_at,repeat('b',64));
 if r->>'refunded_minor'<>'20000' or r->>'remaining_minor'<>'0' or (select review_status from private.finance_v2_refund_totals where order_id=ord)<>'fully_refunded_review' then raise exception 'full balance incorrect';end if;
 insert into fv2_refund_checks values('exact full refund balance and review state',true);
 begin update private.finance_v2_refunds set amount_minor=1 where refund_id='rfnd_fixture_one';raise exception 'mutable refund';exception when check_violation then null;end;
 begin delete from private.finance_v2_refunds where refund_id='rfnd_fixture_one';raise exception 'deleted refund';exception when check_violation then null;end;
 insert into fv2_refund_checks values('refund evidence immutable',true);
 if has_function_privilege('authenticated','private.finance_v2_record_processed_refund(uuid,text,text,integer,text,timestamptz,text)','EXECUTE') or has_function_privilege('service_role','private.finance_v2_record_processed_refund(uuid,text,text,integer,text,timestamptz,text)','EXECUTE') or has_table_privilege('anon','private.finance_v2_refunds','SELECT') or has_table_privilege('authenticated','private.finance_v2_refund_totals','SELECT') then raise exception 'refund evidence API access';end if;
 insert into fv2_refund_checks values('refund evidence denied to API roles',true);
 if history_hash is distinct from (select md5(to_jsonb(c)::text) from private.finance_v2_captures c where c.order_id=ord) or exists(select 1 from private.finance_v2_settlements where order_id=ord) or private.site_project_has_preview_entitlement(d.project_id) then raise exception 'unintended capture or entitlement mutation';end if;
 insert into fv2_refund_checks values('capture unchanged and no publishing entitlement granted',true);
end $$;
select * from fv2_refund_checks order by label;
