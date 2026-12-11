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
 create table private.bmw_test_affiliate_payouts(reference text);
 create table private.bmw_affiliate_payouts(bank_reference text);
 create function private.finance_v2_withdrawable_test_items(p_affiliate uuid)
 returns table(order_id uuid,account_id uuid,cost_revision integer,amount_minor bigint) language sql stable as $$
 select a.order_id,a.account_id,c.revision,c.commission_minor from private.finance_v2_first_acquisitions a
 join private.finance_v2_commission_cost_reviews c on c.order_id=a.order_id
 where a.affiliate_id=p_affiliate and not exists(select 1 from private.finance_v2_test_payout_receipts p where p.order_id=a.order_id)
 $$;`);
 for(const file of ["intake","commission","net-withdrawal"])await db.exec(await read("../../supabase/proposals/finance-v2-refund-"+file+"-draft.sql"));
 const q=(s:string,p:unknown[]=[])=>db.query(s,p);
 const call=async(s:string,p:unknown[]=[]) => (await db.query<{v:any}>(s,p)).rows[0].v;
 await q("select set_config('fixture.actor',$1,false),set_config('fixture.mfa','yes',false)",[id(1)]);
 const add=async(n:number,commission:number,affiliate=20)=>{
  const amount=commission*10;
  await q("insert into private.finance_v2_orders(id,account_id,project_id,amount_minor,currency,payment_mode) values($1,$2,$3,$4,'INR','test')",[id(n),id(n+100),id(n+200),amount]);
  await q("insert into private.finance_v2_first_acquisitions(order_id,account_id,affiliate_id,eligibility,rate_bps,captured_minor) values($1,$2,$3,'referred',1000,$4)",[id(n),id(n+100),id(affiliate),amount]);
  await q("insert into private.finance_v2_commission_cost_reviews values($1,1,$2,1000,$3)",[id(n),amount,commission]);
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
 const result=await record(1001,eligible);assert.equal(result.cash_minor,58000);assert.equal(result.recovery_minor,12000);assert.equal(result.payable,false);
 assert.equal((await record(1001,eligible)).duplicate,true);
 assert.equal((await quote()).recovery_due_minor,0);
 assert.equal((await quote()).gross_minor,0);
 await add(13,70000);const next=await quote();assert.equal(next.net_minor,70000);
 await refund(11,600000);const newDebt=await quote();assert.equal(newDebt.recovery_due_minor,60000);assert.equal(newDebt.net_minor,10000);assert.equal(newDebt.eligible,false);
 await assert.rejects(()=>record(1002,next),/net_withdrawal_quote_changed/);
 assert.equal(await call("select count(*)::int v from private.finance_v2_net_withdrawal_receipts"),1);
 assert.equal(await call("select count(*)::int v from private.finance_v2_net_withdrawal_items"),2);
 assert.equal(await call("select amount_minor v from private.finance_v2_test_payout_receipts where order_id=$1",[id(10)]),12000);
 await assert.rejects(()=>q("delete from private.finance_v2_net_withdrawal_items"),/refund_commission_history_immutable/);
 for(const role of ["anon","authenticated","service_role"])assert.equal(await call("select has_function_privilege($1,'private.finance_v2_record_net_withdrawal_simulation(uuid,uuid,text,bigint,text)','execute') v",[role]),false);
 }finally{await db.close();}
});
