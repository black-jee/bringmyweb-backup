import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const read=(path:string)=>Deno.readTextFile(new URL(path,import.meta.url));
Deno.test("net withdrawal settles refund debt once and preserves original receipts",async()=>{
 const db=new PGlite();
 try{
 await db.exec(await read("./fixtures/finance-v2-site-scoped-integration-schema.sql"));
 await db.exec(`alter table private.finance_v2_orders add primary key(id);
 create table private.finance_v2_refunds(order_id uuid,amount_minor integer);
 create table private.finance_v2_commission_cost_reviews(order_id uuid,revision integer,captured_minor integer,rate_bps integer,commission_minor bigint,primary key(order_id,revision));
 create table private.finance_v2_test_payout_receipts(order_id uuid primary key,amount_minor bigint,reference text);
 create table private.finance_v2_withdrawal_requests(affiliate_id uuid,status text);
 create table private.finance_v2_test_payout_approvals(order_id uuid,approval_revision integer);
 create table private.finance_v2_test_payout_cancellations(order_id uuid,approval_revision integer);
 create table private.bmw_test_affiliate_payouts(reference text);
 create table private.bmw_affiliate_payouts(bank_reference text);
 create table auth.users(id uuid primary key,banned_until timestamptz,raw_app_meta_data jsonb);
 create table private.account_deletion_jobs(user_id uuid);
 create table private.bmw_affiliates(id uuid primary key,owner_user_id uuid,status text);
 create table private.bmw_test_affiliate_destinations(affiliate_id uuid primary key,status text,vpa text);
 create function private.bmw_test_affiliate_my_active() returns uuid language plpgsql as $fixture$
 declare v uuid;
 begin
 select id into strict v from private.bmw_affiliates where owner_user_id=auth.uid() and status='active';
 perform pg_advisory_xact_lock(hashtextextended('bmw-affiliate:'||v::text,0));
 return v;
 end $fixture$;
 create function private.finance_v2_withdrawable_test_items(p_affiliate uuid)
 returns table(order_id uuid,account_id uuid,cost_revision integer,amount_minor bigint) language sql stable as $$
 select a.order_id,a.account_id,c.revision,c.commission_minor from private.finance_v2_first_acquisitions a
 join private.finance_v2_commission_cost_reviews c on c.order_id=a.order_id
 where a.affiliate_id=p_affiliate and not exists(select 1 from private.finance_v2_test_payout_receipts p where p.order_id=a.order_id)
 $$;`);
 for(const file of ["intake","commission","net-withdrawal","net-workflow"])await db.exec(await read("../../supabase/proposals/finance-v2-refund-"+file+"-draft.sql"));
 await db.exec(`CREATE OR REPLACE FUNCTION private.finance_v2_guard_approved_cost()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if exists(select 1 from private.finance_v2_test_payout_receipts where order_id=new.order_id) or exists(
 select 1 from private.finance_v2_test_payout_approvals a where a.order_id=new.order_id and not exists(
 select 1 from private.finance_v2_test_payout_cancellations c where c.order_id=a.order_id and c.approval_revision=a.approval_revision)) then raise exception 'finance_v2_payout_cost_locked' using errcode='55000';end if;
 return new;
end $function$;
create trigger fixture_cost_guard before insert on private.finance_v2_commission_cost_reviews for each row execute function private.finance_v2_guard_approved_cost();`);
 await db.exec(await read("../../supabase/proposals/finance-v2-refund-net-cost-lock-followup.sql"));
 // Isolated release guard fixture: the full release module is tested separately.
 await db.exec(`create function private.finance_v2_require_refund_release() returns void language plpgsql as $fixture$
 begin if current_setting('fixture.refund_release',true) is distinct from 'yes' then raise exception 'finance_v2_refund_release_closed';end if;end $fixture$;`);
 await db.exec(await read("../../supabase/proposals/finance-v2-refund-net-api-draft.sql"));
 await db.exec(`create function public.finance_v2_my_affiliate_overview() returns jsonb language sql as $fixture$
 select '{"referrals":4,"paid_referrals":4,"standard_rate_min":1000,"standard_rate_max":1500,"personal_rate":null,"requests":[],"eligible_minor":999999}'::jsonb
 $fixture$;
 create function private.finance_v2_account_payment_review(uuid) returns boolean language sql as 'select false';
 create function private.finance_v2_affiliate_risk_required(uuid) returns boolean language sql as 'select false';
 create function private.finance_v2_commission_hold_until(uuid) returns timestamptz language sql as 'select now()-interval ''1 day''';
 create table private.finance_v2_settlements(order_id uuid);`);
 await db.exec(await read("../../supabase/proposals/finance-v2-refund-affiliate-history-followup.sql"));
 const q=(s:string,p:unknown[]=[])=>db.query(s,p);
 const call=async(s:string,p:unknown[]=[]) => (await db.query<{v:any}>(s,p)).rows[0].v;
 await q("select set_config('fixture.actor',$1,false),set_config('fixture.mfa','yes',false)",[id(1)]);
 await q("insert into auth.users(id) values($1)",[id(30)]);
 await q("insert into private.bmw_affiliates values($1,$2,'active')",[id(20),id(30)]);
 await q("insert into private.bmw_test_affiliate_destinations values($1,'approved','fixture@test')",[id(20)]);
 const actor=(n:number)=>q("select set_config('fixture.actor',$1,false)",[id(n)]);
 const request=(n:number,x:any)=>call("select private.finance_v2_request_net_withdrawal($1,$2,$3) v",[id(n),x.token,x.net_minor]);
 const review=(n:number,expected:string,action:string,reference:string|null=null)=>call("select private.finance_v2_review_net_withdrawal($1,$2,$3,'Verified owner review',$4) v",[id(n),expected,action,reference]);
 const add=async(n:number,commission:number,affiliate=20)=>{
  const amount=commission*10;
  await q("insert into private.finance_v2_orders(id,account_id,project_id,amount_minor,currency,payment_mode) values($1,$2,$3,$4,'INR','test')",[id(n),id(n+100),id(n+200),amount]);
  await q("insert into private.finance_v2_first_acquisitions(order_id,account_id,affiliate_id,eligibility,rate_bps,captured_minor) values($1,$2,$3,'referred',1000,$4)",[id(n),id(n+100),id(affiliate),amount]);
  await q("insert into private.finance_v2_commission_cost_reviews values($1,1,$2,1000,$3)",[id(n),amount,commission]);
  await q("insert into private.finance_v2_settlements values($1)",[id(n)]);
  await q("update private.finance_v2_first_acquisitions set capture_at=now() where order_id=$1",[id(n)]);
 };
 const quote=()=>call("select private.finance_v2_net_withdrawal_quote($1,array(select distinct account_id from private.finance_v2_first_acquisitions where affiliate_id=$1)) v",[id(20)]);
 const record=(n:number,x:any)=>call("select private.finance_v2_record_net_withdrawal_simulation($1,$2,$3,$4,$5) v",[id(20),id(n),x.token,x.net_minor,"SIM-NET-"+String(n).padStart(8,"0")]);
 const refund=async(n:number,amount:number)=>{await q("insert into private.finance_v2_refunds values($1,$2)",[id(n),amount]);return call("select private.finance_v2_reconcile_refund_commission($1,0,1,$2,0,0,'verified-refund','Verified full refund evidence') v",[id(n),amount]);};
 await add(10,12000);await q("insert into private.finance_v2_test_payout_receipts values($1,12000,'SIM-OLD-001')",[id(10)]);
 await add(11,60000);await add(14,90000,21);
 const before=await quote();assert.equal(before.net_minor,60000);
 await q("insert into private.finance_v2_refunds values($1,120000)",[id(10)]);
 assert.equal((await quote()).review_required,true);
 await assert.rejects(()=>record(1000,before),/net_withdrawal_quote_changed/);
 await call("select private.finance_v2_reconcile_refund_commission($1,0,1,120000,0,0,'verified-refund','Verified full refund evidence') v",[id(10)]);
 const below=await quote();assert.equal(below.recovery_due_minor,12000);assert.equal(below.net_minor,48000);assert.equal(below.eligible,false);
 await add(12,10000);const eligible=await quote();assert.equal(eligible.net_minor,58000);
 await q("insert into private.finance_v2_withdrawal_requests values($1,'approved')",[id(20)]);
 await assert.rejects(()=>record(1001,eligible),/net_withdrawal_quote_changed/);
 await q("delete from private.finance_v2_withdrawal_requests");
 await actor(30);
 assert.equal((await request(1001,eligible)).status,"requested");
 assert.equal((await request(1001,eligible)).status,"requested");
 await assert.rejects(()=>request(1003,eligible),/net_withdrawal_open_request/);
 await assert.rejects(()=>review(1001,"requested","approve"),/finance_v2_owner_mfa_required/);
 await actor(1);
 await assert.rejects(()=>review(1001,"requested","record","SIM-NET-00001001"),/net_withdrawal_transition_invalid/);
 assert.equal((await review(1001,"requested","approve")).status,"approved");
 await q("update private.bmw_test_affiliate_destinations set vpa='changed@test'");
 await assert.rejects(()=>review(1001,"approved","record","SIM-NET-00001001"),/net_withdrawal_quote_changed/);
 await q("update private.bmw_test_affiliate_destinations set vpa='fixture@test'");
 const result=await review(1001,"approved","record","SIM-NET-00001001");
 assert.equal(result.cash_minor,58000);assert.equal(result.payable,false);assert.equal(result.status,"recorded");
 assert.equal((await review(1001,"approved","record","SIM-NET-00001001")).status,"recorded");
 assert.equal(await call("select recovery_minor v from private.finance_v2_net_withdrawal_receipts where id=$1",[id(1001)]),12000);
 assert.equal((await record(1001,eligible)).duplicate,true);
 assert.equal((await quote()).recovery_due_minor,0);
 assert.equal((await quote()).gross_minor,0);
 const revise=(n:number)=>q("insert into private.finance_v2_commission_cost_reviews values($1,2,600000,1000,50000)",[id(n)]);
 await assert.rejects(()=>revise(10),/finance_v2_payout_cost_locked/);
 await assert.rejects(()=>revise(11),/finance_v2_payout_cost_locked/);
 await assert.rejects(()=>revise(12),/finance_v2_payout_cost_locked/);
 // The subsequent refund of order 11 still uses the separate adjustment ledger.

 await add(13,70000);const next=await quote();assert.equal(next.net_minor,70000);
 await actor(30);await request(1002,next);await actor(1);
 await refund(11,600000);
 await assert.rejects(()=>review(1002,"requested","approve"),/net_withdrawal_quote_changed/);
 assert.equal((await review(1002,"requested","reject")).status,"rejected");const newDebt=await quote();assert.equal(newDebt.recovery_due_minor,60000);assert.equal(newDebt.net_minor,10000);assert.equal(newDebt.eligible,false);
 await assert.rejects(()=>record(1002,next),/net_withdrawal_quote_changed/);
 assert.equal(await call("select count(*)::int v from private.finance_v2_net_withdrawal_receipts"),1);
 assert.equal(await call("select count(*)::int v from private.finance_v2_net_withdrawal_events"),3);
 await add(15,80000);
 await q("insert into private.finance_v2_refunds values($1,200000)",[id(15)]);
 assert.equal((await quote()).review_required,true);
 const partial=await call("select private.finance_v2_reconcile_refund_commission($1,0,1,200000,0,0,'verified-partial','Verified partial refund evidence') v",[id(15)]);
 assert.equal(partial.corrected_minor,60000);
 const adjusted=await quote();
 await actor(30);
 await assert.rejects(()=>call("select public.finance_v2_my_net_withdrawal() v"),/finance_v2_refund_release_closed/);
 await q("select set_config('fixture.refund_release','yes',false)");
 const balance=await call("select public.finance_v2_my_net_withdrawal() v");
 assert.equal(balance.net_minor,70000);assert.equal(balance.items,undefined);assert.equal(balance.affiliate_id,undefined);assert.equal(balance.payable,false);
 assert.deepEqual(balance.destination,{vpa:"fixture@test",status:"approved"});
 assert.equal(balance.requests.length,2);
 const history=await call("select public.finance_v2_my_refund_affiliate_history() v");
 assert.equal(history.referrals,4);assert.equal(history.standard_rate_max,1500);assert.equal(history.eligible_minor,undefined);
 assert.equal(history.rows.find((r:any)=>r.order_id===id(15)).corrected_minor,60000);
 assert.equal(history.rows.find((r:any)=>r.order_id===id(11)).corrected_minor,0);
 assert.equal(history.rows.find((r:any)=>r.order_id===id(11)).status,"simulation_recorded");
 assert.equal(history.rows.some((r:any)=>r.order_id===id(14)),false);
 assert.equal(balance.requests.find((r:any)=>r.id===id(1001)).reference,"SIM-NET-00001001");
 assert.equal(balance.requests.find((r:any)=>r.id===id(1002)).reference,null);
 await assert.rejects(()=>call("select public.finance_v2_owner_net_withdrawals(50,0) v"),/finance_v2_owner_mfa_required/);
 await actor(1);
 assert.equal((await call("select public.finance_v2_owner_net_withdrawals(50,0) v")).length,2);
 for(const role of ["anon","service_role"])assert.equal(await call("select has_function_privilege($1,'public.finance_v2_my_net_withdrawal()','execute') v",[role]),false);
 assert.equal(adjusted.gross_minor,130000);
 assert.equal(adjusted.recovery_due_minor,60000);
 assert.equal(adjusted.net_minor,70000);
 assert.equal(adjusted.eligible,true);
 assert.equal(adjusted.items.find((i:any)=>i.order_id===id(15)).amount_minor,60000);
 assert.equal(await call("select count(*)::int v from private.finance_v2_net_withdrawal_items"),2);
 assert.equal(await call("select amount_minor v from private.finance_v2_test_payout_receipts where order_id=$1",[id(10)]),12000);
 await assert.rejects(()=>q("delete from private.finance_v2_net_withdrawal_items"),/refund_commission_history_immutable/);
 await q("insert into private.finance_v2_test_payout_approvals values($1,1)",[id(14)]);
 await assert.rejects(()=>revise(14),/finance_v2_payout_cost_locked/);
 await q("insert into private.finance_v2_test_payout_cancellations values($1,1)",[id(14)]);
 await revise(14);
 assert.equal(await call("select count(*)::int v from private.finance_v2_commission_cost_reviews where order_id=$1",[id(14)]),2);
 for(const role of ["anon","authenticated","service_role"])assert.equal(await call("select has_function_privilege($1,'private.finance_v2_record_net_withdrawal_simulation(uuid,uuid,text,bigint,text)','execute') v",[role]),false);
 }finally{await db.close();}
});
