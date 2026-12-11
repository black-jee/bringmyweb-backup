import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const read=(path:string)=>Deno.readTextFile(new URL(path,import.meta.url));
Deno.test("verified completion is atomic, idempotent and supports subsequent partial refunds",async()=>{
 const db=new PGlite();
 try{
 await db.exec(await read("./fixtures/finance-v2-site-scoped-integration-schema.sql"));
 await db.exec(`alter table private.finance_v2_orders add primary key(id);
 create table private.finance_v2_refunds(order_id uuid,amount_minor integer,refund_id text primary key,provider_payment_id text,currency text);
 create table private.finance_v2_commission_cost_reviews(order_id uuid,revision integer,captured_minor integer,rate_bps integer,commission_minor bigint,primary key(order_id,revision));
 create table private.finance_v2_test_payout_receipts(order_id uuid primary key,amount_minor bigint,reference text);
 create table private.finance_v2_test_payout_approvals(order_id uuid);
 create table private.finance_v2_withdrawal_requests(affiliate_id uuid,status text);
 create table private.finance_v2_withdrawal_items(order_id uuid);
 create table private.account_deletion_jobs(user_id uuid primary key);
 create table auth.users(id uuid primary key);
 create table private.bmw_affiliates(id uuid primary key,owner_user_id uuid);
 create table private.finance_v2_net_withdrawal_requests(affiliate_id uuid,status text);
 create table private.bmw_test_affiliate_payouts(reference text);
 create table private.bmw_affiliate_payouts(bank_reference text);
 create function private.finance_v2_withdrawable_test_items(p_affiliate uuid) returns table(order_id uuid,account_id uuid,cost_revision integer,amount_minor bigint) language sql stable as $fixture$ select null::uuid,null::uuid,null::integer,null::bigint where false $fixture$;
 -- Fixture for existing verified ledger adapter; exercise real recovery wrapper and transaction boundaries.
 create function public.finance_v2_ingest_processed_refund(p_order uuid,p_refund text,p_payment text,p_provider_order text,p_amount integer,p_capture_amount integer,p_currency text,p_created timestamptz,p_hash text) returns jsonb language plpgsql as $fixture$
 declare inserted boolean;
 begin
 if not exists(select 1 from private.finance_v2_captures c where c.order_id=p_order and c.provider_payment_id=p_payment and c.provider_order_id=p_provider_order and c.amount_minor=p_capture_amount and c.currency=p_currency) then raise exception 'fixture_capture_mismatch';end if;
 insert into private.finance_v2_refunds values(p_order,p_amount,p_refund,p_payment,p_currency) on conflict(refund_id) do nothing;
 inserted:=found;
 if not exists(select 1 from private.finance_v2_refunds f where f.refund_id=p_refund and f.order_id=p_order and f.amount_minor=p_amount and f.provider_payment_id=p_payment and f.currency=p_currency) then raise exception 'fixture_refund_conflict';end if;
 return jsonb_build_object('recorded',true,'duplicate',not inserted,'order_id',p_order);
 end $fixture$;
 create or replace function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('role',current_setting('fixture.role',true)) $$;`);
 for(const file of ["intake","commission","access","execution","completion","owner-queue","net-withdrawal","release-api","notifications","email","deletion-guard"])await db.exec(await read("../../supabase/proposals/finance-v2-refund-"+file+"-draft.sql"));
 await db.exec(`CREATE OR REPLACE FUNCTION public.finance_v2_my_history(p_project uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); rows jsonb; more boolean;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 if p_project is not null and not exists(select 1 from public.site_projects p where p.id=p_project and p.owner_user_id=actor) then raise exception 'finance_v2_project_not_owned' using errcode='42501';end if;
 with recent as (
  select o.*,p.status provider_status,c.recorded_at capture_recorded_at,s.starts_at,s.expires_at,s.fulfilled_at
  from private.finance_v2_orders o
  left join private.finance_v2_provider_orders p on p.order_id=o.id
  left join private.finance_v2_captures c on c.order_id=o.id
  left join private.finance_v2_settlements s on s.order_id=o.id
  where o.account_id=actor and (p_project is null or o.project_id=p_project)
  order by o.created_at desc,o.id desc limit 51
 ), numbered as (select *,row_number() over(order by created_at desc,id desc) rn from recent)
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',id,'project_id',project_id,'label',plan_label,'days',duration_days,
  'amount_minor',amount_minor,'currency',currency,'payment_mode',payment_mode,'created_at',created_at,
  'status',case when status='fulfilled' and fulfilled_at is not null then 'fulfilled'
   when status='cancelled' then 'cancelled'
   when capture_recorded_at is not null then 'captured_pending'
   when provider_status in ('requesting','provider_unknown') then 'reconciliation_required'
   when provider_status='created' then 'payment_pending' else 'reserved' end,
  'starts_at',starts_at,'expires_at',expires_at,'capture_recorded_at',capture_recorded_at
 ) order by created_at desc,id desc) filter(where rn<=50),'[]'::jsonb),coalesce(bool_or(rn=51),false)
 into rows,more from numbered;
 return jsonb_build_object('currency','INR','mode','test','rows',rows,'has_more',more);
end $function$;`);
 await db.exec(await read("../../supabase/proposals/finance-v2-refund-payment-history-followup.sql"));
 await db.exec(`drop table private.finance_v2_payment_review;
create table private.finance_v2_dispute_events(order_id uuid);
create view private.finance_v2_refund_totals as  SELECT c.order_id,
    c.amount_minor AS captured_minor,
    COALESCE(sum(r.amount_minor), 0::bigint) AS refunded_minor,
    c.amount_minor - COALESCE(sum(r.amount_minor), 0::bigint) AS remaining_minor,
    count(r.refund_id) AS refund_count,
        CASE
            WHEN count(r.refund_id) = 0 THEN 'no_recorded_refund'::text
            WHEN sum(r.amount_minor) = c.amount_minor THEN 'fully_refunded_review'::text
            ELSE 'partially_refunded_review'::text
        END AS review_status
   FROM private.finance_v2_captures c
     LEFT JOIN private.finance_v2_refunds r ON r.order_id = c.order_id
  GROUP BY c.order_id, c.amount_minor;
create view private.finance_v2_payment_review as  SELECT order_id,
    captured_minor,
    refunded_minor,
    remaining_minor,
    refund_count,
    review_status,
    (EXISTS ( SELECT 1
           FROM private.finance_v2_dispute_events d
          WHERE d.order_id = r.order_id)) AS has_dispute_history,
    refund_count > 0 OR (EXISTS ( SELECT 1
           FROM private.finance_v2_dispute_events d
          WHERE d.order_id = r.order_id)) AS review_required
   FROM private.finance_v2_refund_totals r;`);
 await db.exec(await read("../../supabase/proposals/finance-v2-refund-review-resolution-followup.sql"));
 const q=(s:string,p:unknown[]=[])=>db.query(s,p);
 const call=async(s:string,p:unknown[]=[]) => (await db.query<{v:any}>(s,p)).rows[0].v;
 const actor=(n:number,mfa="yes")=>q("select set_config('fixture.actor',$1,false),set_config('fixture.mfa',$2,false)",[id(n),mfa]);
 const start="2026-12-01T00:00:00Z",end="2026-12-31T00:00:00Z";
 await q("insert into private.finance_v2_orders(id,account_id,project_id,package_id,amount_minor,currency,payment_mode,duration_days,status) values($1,$2,$3,'tpl_biostudio_v1',30000,'INR','test',30,'fulfilled')",[id(10),id(2),id(100)]);
 await q("insert into private.finance_v2_captures(order_id,amount_minor,currency,recorded_at,provider_order_id,provider_payment_id) values($1,30000,'INR',clock_timestamp(),'order_fixture','pay_fixture')",[id(10)]);
 await q("insert into private.finance_v2_settlements(order_id,account_id,project_id,package_id,starts_at,expires_at,coverage_starts_at,fulfilled_at) values($1,$2,$3,'tpl_biostudio_v1',$4,$5,$4,$4)",[id(10),id(2),id(100),start,end]);
 await q("insert into private.finance_v2_first_acquisitions(order_id,account_id,affiliate_id,eligibility,rate_bps,captured_minor) values($1,$2,$3,'referred',1500,30000)",[id(10),id(2),id(20)]);
 await q("insert into private.finance_v2_commission_cost_reviews values($1,1,30000,1500,4500)",[id(10)]);
 const list=()=>call("select private.finance_v2_my_refund_requests($1) v",[id(10)]);
 const request=async(n:number,amount:number)=>{
 await actor(2);const r=await call("select private.finance_v2_request_refund($1,$2,'technical_failure','Verified technical issue') v",[id(10),id(n)]);
 await actor(1);await call("select private.finance_v2_decide_refund($1,'approved',$2,'Verified owner decision') v",[r.request_id,amount]);
 const i=await call("select private.finance_v2_prepare_refund_execution($1) v",[r.request_id]);return i;
 };
 const observe=async(i:any,rf:string)=>{
 await actor(1);
 await call("select private.finance_v2_claim_refund_submission($1) v",[i.request_id]);
 assert.deepEqual(await call("select public.finance_v2_refund_recovery_target($1) v",[i.request_id]),i);
 const recover=(receipt:string,hash="a".repeat(64))=>call("select public.finance_v2_record_refund_recovery($1,$2,$3,$4,$5,$6,'INR',$7,clock_timestamp(),$8) v",[i.request_id,rf,i.provider_payment,i.provider_order,i.amount_minor,i.captured_minor,receipt,hash]);
 await q("select set_config('fixture.role','authenticated',false)");
 await assert.rejects(()=>recover(i.receipt),/refund_execution_service_required/);
 await q("select set_config('fixture.role','service_role',false)");
 await assert.rejects(()=>recover("wrong"),/refund_recovery_identity_mismatch/);
 const v=await recover(i.receipt);assert.equal(v.recorded,true);assert.equal(v.duplicate,false);
 assert.equal((await recover(i.receipt)).duplicate,true);
 await assert.rejects(()=>recover(i.receipt,"b".repeat(64)),/refund_execution_evidence_conflict/);
 return v;
 };
 const finish=(i:any,retained:string|null)=>call("select public.finance_v2_owner_finalize_refund($1,$2,0,0,'verified-cost','Verified completion evidence') v",[i.request_id,retained]);
 const queue=()=>call("select private.finance_v2_owner_refund_queue(50,0) v");
 const hold=()=>call("select private.finance_v2_refund_request_hold($1) v",[id(10)]);
 await actor(2);
 const history=()=>call("select public.finance_v2_my_refund_payment_history(null) v");
 const initialHistory=await history();assert.equal(initialHistory.rows.length,1);assert.equal(initialHistory.rows[0].net_paid_minor,30000);assert.equal(initialHistory.rows[0].refund_state,"none");assert.equal(new Date(initialHistory.rows[0].retained_end).toISOString(),new Date(end).toISOString());
 assert.equal((await call("select public.finance_v2_refund_capability() v")).released,false);
 await assert.rejects(()=>call("select public.finance_v2_submit_refund_request($1,$2,'technical_failure','Verified issue') v",[id(10),id(900)]),/finance_v2_refund_release_closed/);
 await q("insert into private.finance_v2_test_payout_approvals values($1)",[id(10)]);
 await assert.rejects(()=>q("update private.finance_v2_refund_release set enabled=true"));
 await q("update private.finance_v2_refund_release set withdrawal_cutover_ready=true");
 await assert.rejects(()=>q("insert into private.finance_v2_test_payout_approvals values($1)",[id(10)]),/finance_v2_old_payout_path_retired/);
 await q("update private.finance_v2_refund_release set withdrawal_cutover_ready=false");
 await q("insert into auth.users(id) values($1),($2),($3)",[id(2),id(3),id(30)]);
 await q("insert into private.bmw_affiliates values($1,$2)",[id(20),id(30)]);
 const deletion=(n:number)=>q("insert into private.account_deletion_jobs values($1)",[id(n)]);
 const pending=(n:number)=>call("select private.finance_v2_refund_deletion_pending($1) v",[id(n)]);
 const accountHold=()=>call("select private.finance_v2_account_payment_review($1) v",[id(2)]);
 assert.equal(await accountHold(),false);
 const i=await request(1000,10000);
 await assert.rejects(()=>call("select public.finance_v2_claim_refund_submission($1) v",[i.request_id]),/finance_v2_refund_release_closed/);
 const claim=()=>call("select private.finance_v2_claim_refund_submission($1) v",[i.request_id]);
 const permit=await claim();assert.equal(permit.claimed,true);assert.deepEqual(permit.intent,i);
 assert.deepEqual(await claim(),{claimed:false});
 await actor(2);await assert.rejects(claim,/finance_v2_owner_mfa_required/);await actor(1);
 assert.equal(await pending(2),true);
 await assert.rejects(()=>deletion(2),/finance_v2_resolution_required_before_deletion/);
 await assert.rejects(()=>q("delete from auth.users where id=$1",[id(2)]),/finance_v2_resolution_required_before_deletion/);
 assert.equal(await pending(3),false);await deletion(3);
 await q("insert into private.finance_v2_net_withdrawal_requests values($1,'approved')",[id(20)]);
 await assert.rejects(()=>deletion(30),/finance_v2_resolution_required_before_deletion/);
 await q("update private.finance_v2_net_withdrawal_requests set status='recorded'");
 assert.equal(await pending(30),false);
 await assert.rejects(()=>q("insert into private.finance_v2_test_payout_receipts(order_id,amount_minor) values($1,100)",[id(10)]),/finance_v2_old_payout_path_retired/);assert.equal(await hold(),true);assert.equal((await queue())[0].status,"processing");
 await assert.rejects(()=>finish(i,"2026-12-21T00:00:00Z"));
 await observe(i,"rfnd_first");
 assert.equal(await accountHold(),true);
 const context=()=>call("select public.finance_v2_owner_refund_finalization_context($1) v",[i.request_id]);
 const ctx=await context();assert.equal(ctx.full_refund,false);assert.equal(ctx.cumulative_minor,10000);assert.equal(ctx.referred,true);assert.equal(ctx.has_settlement,true);
 await actor(2);await assert.rejects(context,/finance_v2_owner_mfa_required/);await actor(1);
 await actor(2);const pendingHistory=(await history()).rows[0];assert.equal(pendingHistory.refund_state,"partial");assert.equal(pendingHistory.net_paid_minor,20000);assert.equal(pendingHistory.validity_review_required,true);assert.equal(pendingHistory.retained_end,null);assert.equal((await list())[0].status,"reconciling");await assert.rejects(queue,/finance_v2_owner_mfa_required/);
 await assert.rejects(()=>finish(i,"2026-12-21T00:00:00Z"),/finance_v2_owner_mfa_required/);
 await actor(1);await assert.rejects(()=>finish(i,"2027-01-01T00:00:00Z"),/refund_access_end_invalid/);
 assert.equal(await call("select count(*)::int v from private.finance_v2_refund_commission_adjustments"),0);
 assert.equal(await hold(),true);
 assert.equal(await call("select count(*)::int v from private.finance_v2_refund_notifications where event='processed'"),0);
 const first=await finish(i,"2026-12-21T00:00:00Z");assert.equal(first.status,"processed");
 assert.equal(await accountHold(),false);
 await q("insert into private.finance_v2_dispute_events values($1)",[id(10)]);
 assert.equal(await accountHold(),true);
 await q("delete from private.finance_v2_dispute_events where order_id=$1",[id(10)]);
 assert.equal(await accountHold(),false);
 assert.equal((await finish(i,"2026-12-21T00:00:00Z")).duplicate,true);assert.equal((await queue())[0].remaining_minor,20000);assert.equal((await queue())[0].status,"processed");assert.equal(await hold(),false);
 await actor(2);const partialHistory=(await history()).rows[0];assert.equal(partialHistory.refunded_minor,10000);assert.equal(new Date(partialHistory.retained_end).toISOString(),"2026-12-21T00:00:00.000Z");assert.equal(partialHistory.validity_review_required,false);assert.equal((await list())[0].status,"processed");
 await actor(3);assert.equal((await history()).rows.length,0);await assert.rejects(list,/refund_order_unavailable/);
 const second=await request(1001,20000);assert.equal(second.baseline_refunded_minor,10000);
 await observe(second,"rfnd_second");
 assert.equal(await accountHold(),true);
 const full=await call("select public.finance_v2_owner_refund_finalization_context($1) v",[second.request_id]);
 assert.equal(full.full_refund,true);assert.equal(full.cumulative_minor,30000);
 assert.equal(new Date(full.retained_end_limit).toISOString(),new Date("2026-12-21T00:00:00Z").toISOString());
 await finish(second,null);
 assert.equal(await accountHold(),false);
 await actor(2);const fullHistory=(await history()).rows[0];assert.equal(fullHistory.refund_state,"full");assert.equal(fullHistory.net_paid_minor,0);assert.equal(new Date(fullHistory.retained_end).toISOString(),new Date(start).toISOString());assert.equal(new Date(fullHistory.expires_at).toISOString(),new Date(end).toISOString());await actor(1);
 assert.equal(await pending(2),false);

 assert.equal(await hold(),false);
 await q("update private.finance_v2_refund_release set enabled=true,withdrawal_cutover_ready=true,publishing_cutover_ready=true,provider_acceptance_ready=true,retention_ready=true,policy_ready=true");
 await actor(2);assert.equal((await call("select public.finance_v2_refund_capability() v")).released,true);
 assert.equal((await call("select public.finance_v2_list_refund_requests($1) v",[id(10)])).length,2);
 const notices=await call("select public.finance_v2_my_refund_notifications(30) v");
 assert.equal(notices.length,6);
 const emailTarget=()=>call("select public.finance_v2_owner_refund_email_target() v");
 await assert.rejects(emailTarget,/finance_v2_owner_mfa_required/);
 await actor(1);const target=await emailTarget();assert.equal(target.event,"requested");assert.equal(target.account_id,undefined);
 await actor(2);
 const reserve=()=>call("select public.finance_v2_claim_refund_email($1,'processed') v",[second.request_id]);
 await q("select set_config('fixture.role','authenticated',false)");
 await assert.rejects(reserve,/refund_email_service_required/);
 await q("select set_config('fixture.role','service_role',false)");
 const reservation=await reserve();assert.equal(reservation.claimed,true);assert.equal(reservation.amount_minor,20000);assert.equal(reservation.account_id,undefined);
 assert.deepEqual(await reserve(),{claimed:false});
 const result=()=>call("select public.finance_v2_finish_refund_email($1,'accepted','fixture-message') v",[reservation.attempt_id]);
 assert.equal((await result()).duplicate,false);assert.equal((await result()).duplicate,true);
 await assert.rejects(()=>call("select public.finance_v2_finish_refund_email($1,'uncertain',null) v",[reservation.attempt_id]),/refund_email_result_conflict/);
 assert.equal(await call("select count(*)::int v from private.finance_v2_refund_email_attempts"),1);
 await q("select set_config('fixture.role','authenticated',false)");
 await assert.rejects(result,/refund_email_service_required/);
 assert.equal(await call("select has_function_privilege('authenticated','public.finance_v2_claim_refund_email(uuid,text)','execute') v"),false);
 assert.equal(await call("select has_function_privilege('service_role','public.finance_v2_claim_refund_email(uuid,text)','execute') v"),true);
 assert.equal(notices.filter((n:any)=>n.event==="processed").length,2);
 assert.equal(notices.filter((n:any)=>n.event==="processed").reduce((sum:number,n:any)=>sum+n.amount_minor,0),30000);
 assert.equal(notices.every((n:any)=>n.order_id===id(10)&&n.account_id===undefined&&n.details===undefined),true);
 await actor(3);assert.deepEqual(await call("select public.finance_v2_my_refund_notifications(30) v"),[]);
 await actor(2);
 await assert.rejects(()=>q("delete from private.finance_v2_refund_notifications"),/refund_commission_history_immutable/);
 for(const role of ["anon","service_role"])assert.equal(await call("select has_function_privilege($1,'public.finance_v2_my_refund_notifications(integer)','execute') v",[role]),false);
 await assert.rejects(()=>call("select public.finance_v2_list_owner_refunds(50,0) v"),/finance_v2_owner_mfa_required/);
 await actor(1);
 assert.equal((await call("select public.finance_v2_list_owner_refunds(50,0) v")).length,2);
 assert.equal(await call("select corrected_commission_minor v from private.finance_v2_refund_commission_adjustments order by revision desc limit 1"),0);
 assert.equal(await call("select count(*)::int v from private.finance_v2_refund_completions"),2);
 assert.equal(await call("select count(*)::int v from private.finance_v2_refunds"),2);
 assert.equal(new Date(await call("select retained_end v from private.finance_v2_refund_access_adjustments order by revision desc limit 1")).toISOString(),new Date(start).toISOString());
 assert.equal(new Date(await call("select expires_at v from private.finance_v2_settlements where order_id=$1",[id(10)])).toISOString(),new Date(end).toISOString());
 for(const role of ["anon","authenticated","service_role"])assert.equal(await call("select has_function_privilege($1,'private.finance_v2_finalize_refund(uuid,timestamptz,integer,integer,text,text)','execute') v",[role]),false);
 await deletion(2);
 await q("delete from auth.users where id=$1",[id(2)]);
 assert.equal(await call("select count(*)::int v from private.finance_v2_refund_completions"),2);
 assert.equal(await call("select count(*)::int v from private.finance_v2_refund_notifications"),6);
 }finally{await db.close();}
});
