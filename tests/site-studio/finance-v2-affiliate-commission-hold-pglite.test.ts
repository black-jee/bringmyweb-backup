import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const read=(p:string)=>Deno.readTextFile(new URL(p,import.meta.url));
Deno.test("15 day commission hold blocks approval and receipt before expiry, preserves reviews and rollback",async()=>{
 const db=new PGlite();
 try{
 await db.exec(`
 create schema private;create schema auth;create role anon;create role authenticated;create role service_role;
 create table auth.users(id uuid,banned_until timestamptz,raw_app_meta_data jsonb);
 create table private.account_deletion_jobs(user_id uuid);
 create table private.finance_v2_first_acquisitions(order_id uuid primary key,account_id uuid,affiliate_id uuid,eligibility text,rate_bps integer,capture_at timestamptz);
 create table private.finance_v2_settlements(order_id uuid primary key,fulfilled_at timestamptz);
 create table private.finance_v2_commission_cost_reviews(order_id uuid,revision integer,commission_minor bigint);
 create table private.bmw_affiliates(id uuid,owner_user_id uuid,status text,referral_code text);
 create table private.bmw_test_affiliate_destinations(affiliate_id uuid,status text,vpa text);
 create table private.finance_v2_test_payout_approvals(order_id uuid,approval_revision integer,cost_revision integer,affiliate_id uuid,amount_minor bigint,test_destination text,approved_by uuid,approved_at timestamptz default now());
 create table private.finance_v2_test_payout_cancellations(order_id uuid,approval_revision integer);
 create table private.finance_v2_test_payout_receipts(order_id uuid primary key,approval_revision integer,reference text,amount_minor bigint,recorded_by uuid,recorded_at timestamptz default now());
 create table private.bmw_test_affiliate_payouts(reference text);
 create table private.bmw_affiliate_payouts(bank_reference text);
 create table private.fixture_review(account_id uuid);
 create function private.finance_v2_account_payment_review(p_account uuid) returns boolean language sql as $$select exists(select 1 from private.fixture_review where account_id=p_account)$$;
 create function private.finance_v2_require_owner() returns uuid language sql as $$select '00000000-0000-4000-8000-000000000001'::uuid$$;
 create function private.bmw_test_affiliate_my_active() returns uuid language sql as $$select '00000000-0000-4000-8000-000000000010'::uuid$$;
 `);
 const rollback=await read("../../supabase/proposals/finance-v2-affiliate-commission-hold-rollback.sql");
 // Install previous exact functions, excluding the rollback-only helper removal.
 await db.exec(rollback.replace("drop function private.finance_v2_commission_hold_until(uuid);",""));
 let proposal=await read("../../supabase/proposals/finance-v2-affiliate-commission-hold.sql");
 // Match formatter-specific fingerprints of the exact original fixture functions.
 for(const match of [...proposal.matchAll(/pg_get_functiondef\('([^']+)'::regprocedure\)\) is distinct from '([a-f0-9]{32})'/g)]){
  const actual=(await db.query<{h:string}>("select md5(pg_get_functiondef($1::regprocedure)) h",[match[1]])).rows[0].h;
  proposal=proposal.replace(match[2],actual);
 }
 await db.exec(proposal);
 const q=(s:string,p:unknown[]=[])=>db.query(s,p);
 await q("insert into auth.users values($1,null,'{}')",[id(2)]);
 await q("insert into private.bmw_affiliates values($1,$2,'active','PARTNERAAAA1')",[id(10),id(2)]);
 await q("insert into private.bmw_test_affiliate_destinations values($1,'approved','fixture@upi')",[id(10)]);
 for(const [order,days,fulfillment] of [[101,16,1],[102,16,16],[103,16,16],[104,1,1],[105,15,15],[106,16,16]]){
  await q("insert into private.finance_v2_first_acquisitions values($1,$2,$3,'referred',1500,now()-$4::integer*interval '24 hours')",[id(order),id(order+100),id(10),days]);
  await q("insert into private.finance_v2_settlements values($1,now()-$2::integer*interval '24 hours')",[id(order),fulfillment]);
  await q("insert into private.finance_v2_commission_cost_reviews values($1,1,6000)",[id(order)]);
 }
 await q("delete from private.finance_v2_settlements where order_id=$1",[id(106)]);
 await q("insert into private.fixture_review values($1)",[id(203)]);
 const approve=(n:number)=>q("select public.finance_v2_owner_approve_test_payout($1,1,6000::bigint) d",[id(n)]);
 const record=(n:number,ref:string)=>q("select public.finance_v2_owner_record_test_payout($1,6000::bigint,$2) d",[id(n),ref]);
 await assert.rejects(()=>approve(101),/commission_hold_active/);
 await assert.rejects(()=>approve(104),/commission_hold_active/);
 await assert.rejects(()=>approve(103),/payout_review_required/);
 await assert.rejects(()=>approve(106),/payout_review_required/);
 // Old approval alone cannot bypass the hold.
 await q("insert into private.finance_v2_test_payout_approvals(order_id,approval_revision,cost_revision,affiliate_id,amount_minor,test_destination,approved_by) values($1,1,1,$2,6000,'fixture@upi',$3)",[id(104),id(10),id(1)]);
 await assert.rejects(()=>record(104,"SIM-HOLD-0001"),/commission_hold_active/);
 await approve(102);await approve(105);
 await record(102,"SIM-RECORD-001");await record(102,"SIM-RECORD-001");
 const owner=(await db.query<{d:any[]}>("select public.finance_v2_owner_test_payout_queue(100,0) d")).rows[0].d;
 const affiliate=(await db.query<{d:{rows:any[];payable:boolean}}>("select public.finance_v2_my_affiliate_earnings() d")).rows[0].d;
 const status=(rows:any[],n:number)=>rows.find(r=>r.order_id===id(n))?.status;
 assert.equal(status(owner,101),"holding_period");assert.equal(status(affiliate.rows,104),"holding_period");
 assert.equal(status(owner,102),"simulation_recorded");assert.equal(status(affiliate.rows,102),"simulation_recorded");
 assert.equal(status(owner,103),"financial_review");assert.equal(status(affiliate.rows,103),"review_required");
 assert.equal(status(owner,106),"fulfillment_pending");assert.equal(affiliate.payable,false);
 const dates=(await db.query<{held:boolean;missing:boolean}>("select private.finance_v2_commission_hold_until($1)>now() held,private.finance_v2_commission_hold_until($2) is null missing",[id(101),id(106)])).rows[0];
 assert.ok(dates.held&&dates.missing);
 await db.exec(rollback);
 assert.equal((await db.query<{absent:boolean}>("select to_regprocedure('private.finance_v2_commission_hold_until(uuid)') is null absent")).rows[0].absent,true);
 }finally{await db.close();}
});
