-- Run within a rollback transaction after all three legacy renewal proposals.
create temp table fv2_binding_checks(label text primary key,passed boolean not null);
do $$declare x record; plan uuid; ord uuid; a jsonb; w jsonb; owner_id uuid; v_source uuid; v_order text; v_payment text; v_amount integer; saved jsonb; v_obs uuid; begin
 select d.id,d.revision,d.project_id,d.owner_user_id,d.package_id,private.finance_v2_legacy_anchor(d.project_id,d.owner_user_id,clock_timestamp()) as anchor into strict x from public.site_drafts d
 where d.package_id in ('tpl_biostudio_v1','tpl_skillbridge_education_v1') and private.finance_v2_legacy_anchor(d.project_id,d.owner_user_id,clock_timestamp())->>'source_kind'='fixed_purchase' order by d.id limit 1;
 select id into strict owner_id from public.profiles where platform_role='owner';
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal2')::text,true);
 plan:=(public.finance_v2_owner_save_plan(null,0,x.package_id,'Rollback legacy binding fixture',8,20000,10000,1500,true,'Rollback legacy acceptance only')->>'id')::uuid;
 insert into private.finance_v2_orders(account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps)
 values(x.owner_user_id,x.project_id,x.id,x.revision,x.package_id,plan,1,gen_random_uuid(),'Rollback legacy binding fixture',8,20000,20000,'regular',1500) returning id into ord;
 a:=private.finance_v2_bind_legacy_order(ord,x.owner_user_id);
 if a is distinct from x.anchor or private.finance_v2_bind_legacy_order(ord,x.owner_user_id) is distinct from a then raise exception 'binding not deterministic';end if;
 if (select count(*) from private.finance_v2_legacy_bindings where order_id=ord)<>1 then raise exception 'duplicate binding';end if;
 select prior_billing into saved from private.finance_v2_legacy_bindings where order_id=ord;
 if saved is distinct from (select to_jsonb(b) from public.site_billing_accounts b where project_id=x.project_id) then raise exception 'mirror snapshot differs';end if;
 insert into fv2_binding_checks values('exact order replay and original billing snapshot',true);
 begin perform private.finance_v2_bind_legacy_order(ord,gen_random_uuid());raise exception 'wrong actor bound';exception when insufficient_privilege then null;end;
 if private.finance_v2_legacy_bound_window(ord,gen_random_uuid()) is not null then raise exception 'wrong actor window';end if;
 insert into fv2_binding_checks values('wrong account denied',true);
 if private.finance_v2_legacy_bound_window(ord,x.owner_user_id) is not null then raise exception 'window without observation';end if;
 insert into private.finance_v2_legacy_observations(order_id,evidence_hash,observed_at) values(ord,repeat('a',64),clock_timestamp()-interval '10 minutes');
 if private.finance_v2_legacy_bound_window(ord,x.owner_user_id) is not null then raise exception 'stale evidence accepted';end if;
 insert into fv2_binding_checks values('missing or stale capture evidence denied',true);
 v_source:=(a->>'source_order_id')::uuid;v_order:=a->>'provider_order_id';v_payment:=a->>'provider_payment_id';v_amount:=(a->>'provider_amount_minor')::int;
 begin perform private.finance_v2_observe_legacy_capture(ord,x.owner_user_id,v_source,v_order,v_payment,v_amount+1,'INR',repeat('b',64));raise exception 'wrong amount accepted';exception when check_violation then null;end;
 begin perform private.finance_v2_observe_legacy_capture(ord,x.owner_user_id,v_source,v_order,'pay_wrong',v_amount,'INR',repeat('b',64));raise exception 'wrong payment accepted';exception when check_violation then null;end;
 insert into fv2_binding_checks values('wrong payment and amount denied',true);
 v_obs:=private.finance_v2_observe_legacy_capture(ord,x.owner_user_id,v_source,v_order,v_payment,v_amount,'INR',repeat('b',64));
 w:=private.finance_v2_legacy_bound_window(ord,x.owner_user_id);
 if w is null or w->'anchor' is distinct from a or (w->>'expires_at')::timestamptz is distinct from greatest(statement_timestamp(),(a->>'expires_at')::timestamptz)+interval '192 hours' then raise exception 'incorrect fresh window';end if;
 insert into fv2_binding_checks values('fresh exact evidence permits internal carryover window only',true);
 begin update private.finance_v2_legacy_bindings set anchor='{}' where order_id=ord;raise exception 'mutable anchor';exception when check_violation then null;end;
 begin delete from private.finance_v2_legacy_observations where id=v_obs;raise exception 'deleted evidence';exception when check_violation then null;end;
 insert into fv2_binding_checks values('evidence immutable',true);
 update private.finance_v2_orders set duration_days=9 where id=ord;
 if private.finance_v2_legacy_bound_window(ord,x.owner_user_id) is not null then raise exception 'changed terms accepted';end if;
 update private.finance_v2_orders set duration_days=8,status='cancelled',cancelled_at=clock_timestamp() where id=ord;
 if private.finance_v2_legacy_bound_window(ord,x.owner_user_id) is not null then raise exception 'cancelled order accepted';end if;
 insert into fv2_binding_checks values('changed and cancelled order denied',true);
 if has_function_privilege('authenticated','private.finance_v2_observe_legacy_capture(uuid,uuid,uuid,text,text,integer,text,text)','EXECUTE') or has_table_privilege('service_role','private.finance_v2_legacy_bindings','INSERT') or has_function_privilege('anon','private.finance_v2_bind_legacy_order(uuid,uuid)','EXECUTE') then raise exception 'API ACL failure';end if;
 insert into fv2_binding_checks values('API role access denied',true);
 if exists(select 1 from private.finance_v2_provider_orders where order_id=ord) or exists(select 1 from private.finance_v2_settlements where order_id=ord) or (select to_jsonb(b) from public.site_billing_accounts b where project_id=x.project_id) is distinct from saved then raise exception 'unexpected financial mutation';end if;
 insert into fv2_binding_checks values('no payment settlement or original billing changes',true);
end $$;
select * from fv2_binding_checks order by label;
