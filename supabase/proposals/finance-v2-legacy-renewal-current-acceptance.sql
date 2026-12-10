-- Synthetic captures only; wrap the proposals and this fixture in BEGIN/ROLLBACK.
-- The current SkillBridge historical fixture has unresolved created provider orders.
-- Do not bypass the existing-order guard to make this fixture green.
create temp table fv2_legacy_settlement_checks(label text primary key,passed boolean not null);
do $$declare x record; d record; owner_id uuid; plan uuid; ord uuid; a jsonb; result jsonb; s private.finance_v2_settlements%rowtype; v_prior_billing jsonb; history_fingerprint text; old_end timestamptz; chosen boolean:=false;
begin
 for d in select sd.id,sd.revision,sd.project_id,sd.owner_user_id,sd.package_id,private.finance_v2_legacy_anchor(sd.project_id,sd.owner_user_id,clock_timestamp()) as anchor from public.site_drafts sd
 where sd.package_id='tpl_biostudio_v1' and private.finance_v2_legacy_anchor(sd.project_id,sd.owner_user_id,clock_timestamp())->>'source_kind'='fixed_purchase' and private.site_legal_action_allowed(sd.owner_user_id,sd.project_id,sd.id,sd.revision) order by sd.id loop
  begin perform private.commercial_test_assert_new_intent(d.owner_user_id,d.project_id,null);x:=d;chosen:=true;exit;exception when sqlstate '55000' then null;end;
 end loop;
 if not chosen then raise exception 'no eligible existing direct-purchase fixture';end if;
 select id into strict owner_id from public.profiles where platform_role='owner';
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal2')::text,true);
 plan:=(public.finance_v2_owner_save_plan(null,0,x.package_id,'Rollback legacy settlement',8,20000,10000,1500,true,'Rollback legacy settlement acceptance only')->>'id')::uuid;
 select to_jsonb(b) into v_prior_billing from public.site_billing_accounts b where project_id=x.project_id;
 select md5(coalesce(jsonb_agg(to_jsonb(o) order by o.id)::text,'')) into history_fingerprint from private.site_test_payment_orders o;
 old_end:=(x.anchor->>'expires_at')::timestamptz;
 insert into private.finance_v2_orders(account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps)
 values(x.owner_user_id,x.project_id,x.id,x.revision,x.package_id,plan,1,gen_random_uuid(),'Rollback legacy settlement',8,20000,20000,'regular',1500) returning id into ord;
 a:=private.finance_v2_bind_legacy_order(ord,x.owner_user_id);
 perform private.finance_v2_freeze_affiliate(ord,x.owner_user_id);
 if not exists(select 1 from private.finance_v2_affiliate_snapshots where order_id=ord and eligibility='prior_purchase' and rate_bps=0 and affiliate_id is null) then raise exception 'legacy renewal commission leakage';end if;
 insert into fv2_legacy_settlement_checks values('legacy purchase cannot earn a second first purchase commission',true);
 insert into private.finance_v2_provider_orders(order_id,receipt,status,provider_order_id)
 values(ord,'fv2_'||replace(ord::text,'-',''),'created','order_fv2_legacy_fixture');
 perform set_config('request.jwt.claims',jsonb_build_object('role','service_role')::text,true);
 perform public.finance_v2_record_capture(ord,'order_fv2_legacy_fixture','pay_fv2_legacy_fixture',20000,'INR',clock_timestamp(),repeat('c',64));
 -- Synthetic fixture uses one statement; emulate capture committed before settlement statement.
 update private.finance_v2_captures set recorded_at=statement_timestamp() where order_id=ord;
 update private.finance_v2_checkout_release set fulfillment_ready=true;
 begin perform public.finance_v2_fulfill(ord);raise exception 'closed legacy gate bypass';exception when sqlstate '55000' then if sqlerrm<>'finance_v2_legacy_conversion_review_required' then raise;end if;end;
 insert into fv2_legacy_settlement_checks values('closed legacy settlement gate',true);
 update private.finance_v2_checkout_release set legacy_renewal_ready=true;
 begin perform public.finance_v2_fulfill(ord);raise exception 'missing historical verification bypass';exception when sqlstate '55000' then if sqlerrm<>'finance_v2_legacy_conversion_review_required' then raise;end if;end;
 insert into fv2_legacy_settlement_checks values('new capture alone cannot grant historical carryover',true);
 perform private.finance_v2_observe_legacy_capture(ord,x.owner_user_id,(a->>'source_order_id')::uuid,a->>'provider_order_id',a->>'provider_payment_id',(a->>'provider_amount_minor')::int,'INR',repeat('d',64));
 result:=public.finance_v2_fulfill(ord);
 if result->>'applied'<>'true' then raise exception 'settlement failed';end if;
 select * into strict s from private.finance_v2_settlements where order_id=ord;
 if s.starts_at is distinct from greatest(old_end,statement_timestamp()) or s.expires_at is distinct from greatest(old_end,statement_timestamp())+interval '192 hours' or not private.site_project_has_preview_entitlement(x.project_id) then raise exception 'carryover validity mismatch';end if;
 insert into fv2_legacy_settlement_checks values('atomic conversion preserves old expiry plus eight purchased days',true);
 if not exists(select 1 from private.finance_v2_legacy_carryovers co join private.finance_v2_legacy_bindings b on b.order_id=co.order_id join private.finance_v2_legacy_observations ob on ob.id=co.observation_id and ob.order_id=co.order_id where co.order_id=ord and co.source_order_id=(a->>'source_order_id')::uuid and b.prior_billing=v_prior_billing and b.anchor=a) then raise exception 'missing historical linkage';end if;
 if history_fingerprint is distinct from (select md5(coalesce(jsonb_agg(to_jsonb(o) order by o.id)::text,'')) from private.site_test_payment_orders o) then raise exception 'old payment rows changed';end if;
 insert into fv2_legacy_settlement_checks values('original billing and historical payment rows preserved',true);
 if public.finance_v2_fulfill(ord)->>'applied'<>'false' or (select billing_period_end from public.site_billing_accounts where project_id=x.project_id) is distinct from s.expires_at then raise exception 'duplicate extended expiry';end if;
 insert into fv2_legacy_settlement_checks values('idempotent settlement replay cannot add days twice',true);
 begin update private.finance_v2_legacy_carryovers set source_order_id=gen_random_uuid() where order_id=ord;raise exception 'carryover mutable';exception when check_violation then null;end;
 insert into fv2_legacy_settlement_checks values('consumed source evidence immutable',true);
 if has_table_privilege('authenticated','private.finance_v2_legacy_carryovers','SELECT') or has_table_privilege('service_role','private.finance_v2_legacy_carryovers','INSERT') then raise exception 'carryover ACL failure';end if;
 insert into fv2_legacy_settlement_checks values('carryover ledger inaccessible to API roles',true);
end $$;
select * from fv2_legacy_settlement_checks order by label;
