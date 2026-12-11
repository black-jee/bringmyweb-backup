import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const read=(p:string)=>Deno.readTextFile(new URL(p,import.meta.url));
Deno.test("batch withdrawals use one immutable allocation, minimum ₹500, current costs and no overlapping payout entry points",async()=>{
 const db=new PGlite();
 try{
 await db.exec(`
 create schema private;create schema auth;create role anon;create role authenticated;create role service_role;
 create table auth.users(id uuid,banned_until timestamptz,raw_app_meta_data jsonb);
 create table private.account_deletion_jobs(user_id uuid);
 create table private.finance_v2_first_acquisitions(order_id uuid primary key,account_id uuid,affiliate_id uuid,eligibility text,rate_bps integer,capture_at timestamptz);
 create table private.finance_v2_settlements(order_id uuid primary key,fulfilled_at timestamptz);
 create table private.finance_v2_commission_cost_reviews(order_id uuid,revision integer,commission_minor bigint,primary key(order_id,revision));
 create table private.bmw_affiliates(id uuid primary key,owner_user_id uuid,status text,referral_code text);
 create table private.bmw_test_affiliate_destinations(affiliate_id uuid primary key,status text,vpa text,updated_at timestamptz,reviewed_by uuid);
 create table private.finance_v2_test_payout_approvals(order_id uuid,approval_revision integer,cost_revision integer,affiliate_id uuid,amount_minor bigint,test_destination text,approved_by uuid,approved_at timestamptz default now());
 create table private.finance_v2_test_payout_cancellations(order_id uuid,approval_revision integer,reason text,cancelled_by uuid);
 create table private.finance_v2_test_payout_receipts(order_id uuid primary key,approval_revision integer,reference text,amount_minor bigint,recorded_by uuid,recorded_at timestamptz default now());
 create table private.bmw_test_affiliate_payouts(reference text,affiliate_id uuid,status text);
 create table private.bmw_affiliate_payouts(bank_reference text);
 create table private.fixture_review(account_id uuid);
 create function private.finance_v2_account_payment_review(p_account uuid) returns boolean language sql as $$select exists(select 1 from private.fixture_review where account_id=p_account)$$;

 create table private.bmw_affiliate_program_settings(singleton boolean,enabled boolean,withdrawals_enabled boolean);
 insert into private.bmw_affiliate_program_settings values(true,true,false);
 create table private.bmw_affiliate_attributions(affiliate_id uuid,referred_user_id uuid);
 create table private.finance_v2_plans(id uuid primary key);
 create table private.finance_v2_plan_revisions(plan_id uuid,revision integer,affiliate_bps integer,enabled boolean);
 create table private.finance_v2_affiliate_rate_revisions(affiliate_id uuid,revision integer,rate_bps integer,enabled boolean,expires_at timestamptz);
 create function private.fixture_actor() returns uuid language sql stable as $$select nullif(current_setting('fixture.actor',true),'')::uuid$$;
 create function private.finance_v2_require_owner() returns uuid language plpgsql security definer set search_path='' as $$begin if private.fixture_actor() is distinct from '00000000-0000-4000-8000-000000000001'::uuid then raise exception 'owner_required';end if;return private.fixture_actor();end$$;
 create function private.bmw_test_affiliate_my_active() returns uuid language plpgsql security definer set search_path='' as $$declare a uuid;begin select id into a from private.bmw_affiliates where owner_user_id=private.fixture_actor() and status='active';if a is null then raise exception 'test_affiliate_access_denied';end if;perform pg_advisory_xact_lock(hashtextextended('bmw-affiliate:'||a::text,0));return a;end$$;
`);
 const q=(s:string,p:unknown[]=[])=>db.query(s,p);
 async function patchBaseline(source:string){
  for(const m of [...source.matchAll(/pg_get_functiondef\('([^']+)'::regprocedure\)\) is distinct from '([a-f0-9]{32})'/g)]){
   const h=(await db.query<{h:string}>("select md5(pg_get_functiondef($1::regprocedure)) h",[m[1]])).rows[0].h;source=source.replace(m[2],h);
  }
  return source;
 }
 const old=await read("../../supabase/proposals/finance-v2-affiliate-commission-hold-rollback.sql");
 await db.exec(old.replace("drop function private.finance_v2_commission_hold_until(uuid);",""));
 await db.exec(await patchBaseline(await read("../../supabase/proposals/finance-v2-affiliate-commission-hold.sql")));
 await db.exec(await read("./fixtures/finance-v2-batch-withdrawal-prior-functions.sql"));
 const batch=await patchBaseline(await read("../../supabase/proposals/finance-v2-affiliate-batch-withdrawals.sql"));
 const rollback=await read("../../supabase/proposals/finance-v2-affiliate-batch-withdrawals-rollback.sql");
 await db.exec(batch);
 await db.exec(rollback);
 assert.equal((await db.query<{absent:boolean}>("select to_regclass('private.finance_v2_withdrawal_requests') is null absent")).rows[0].absent,true);
 await db.exec(batch);
 for(const u of [2,3])await q("insert into auth.users values($1,null,'{}')",[id(u)]);
 await q("insert into private.bmw_affiliates values($1,$2,'active','PARTNERAAAA1'),($3,$4,'active','PARTNERBBBB2')",[id(10),id(2),id(20),id(3)]);
 await q("insert into private.bmw_test_affiliate_destinations(affiliate_id,status,vpa) values($1,'approved','alpha@test'),($2,'approved','beta@test')",[id(10),id(20)]);
 await q("insert into private.finance_v2_plans values($1)",[id(30)]);
 await q("insert into private.finance_v2_plan_revisions values($1,1,2000,true),($1,2,1500,true)",[id(30)]);
 await q("insert into private.finance_v2_affiliate_rate_revisions values($1,1,5000,true,now()+interval '1 day')",[id(10)]);
 for(const [order,affiliate,amount,days] of [[101,10,30000,16],[102,10,25000,16],[103,10,60000,1],[104,20,49999,16],[105,10,70000,16]]){
  await q("insert into private.finance_v2_first_acquisitions values($1,$2,$3,'referred',1500,now()-$4::integer*interval '24 hours')",[id(order),id(order+100),id(affiliate),days]);
  await q("insert into private.finance_v2_settlements values($1,now()-$2::integer*interval '24 hours')",[id(order),days]);
  await q("insert into private.finance_v2_commission_cost_reviews values($1,1,$2)",[id(order),amount]);
  await q("insert into private.bmw_affiliate_attributions values($1,$2)",[id(affiliate),id(order+100)]);
 }
 await q("insert into private.fixture_review values($1)",[id(205)]);
 const actor=async(n:number)=>q("select set_config('fixture.actor',$1,false)",[id(n)]);
 const overview=async()=>(await db.query<{d:any}>("select public.finance_v2_my_affiliate_overview() d")).rows[0].d;
 const request=async(n:number)=>(await db.query<{d:any}>("select public.finance_v2_request_test_withdrawal($1::bigint) d",[n])).rows[0].d;
 const decision=async(req:string,status:string,amount:number,action:string,ref:string|null=null)=>(await db.query<{d:any}>("select public.finance_v2_owner_review_test_withdrawal($1,$2,$3::bigint,$4,$5,'Fixture decision reason') d",[req,status,amount,action,ref])).rows[0].d;
 await db.exec("set role authenticated");await actor(2);
 let d=await overview();assert.equal(d.eligible_minor,55000);assert.equal(d.pending_minor,130000);assert.equal(d.referrals,4);assert.equal(d.paid_referrals,4);assert.equal(d.personal_rate.rate_bps,5000);assert.equal(d.standard_rate_min,1500);assert.equal(d.payable,false);
 await db.exec("reset role");
 await q("insert into private.bmw_test_affiliate_payouts values('SIM-LEGACY-001',$1,'requested')",[id(10)]);
 await db.exec("set role authenticated");
 await assert.rejects(()=>request(55000),/open_earlier_test_withdrawal/);
 await db.exec("reset role");await q("delete from private.bmw_test_affiliate_payouts where reference='SIM-LEGACY-001'");await db.exec("set role authenticated");
 await assert.rejects(()=>request(50000),/balance_changed/);
 const first=await request(55000);assert.equal(first.status,"requested");assert.equal((await request(55000)).id,first.id);
 d=await overview();assert.equal(d.eligible_minor,0);assert.equal(d.reserved_minor,55000);
 await assert.rejects(()=>q("select public.bmw_test_affiliate_submit_upi('changed@test')"),/open_v2_test_withdrawal/);
 await assert.rejects(()=>q("select public.bmw_test_affiliate_request()"),/open_v2_test_withdrawal/);
 await assert.rejects(()=>decision(first.id,"requested",55000,"approve"),/owner_required/);
 await actor(3);assert.equal((await overview()).eligible_minor,49999);assert.equal((await overview()).requests.length,0);await assert.rejects(()=>request(49999),/minimum_500/);
 await actor(1);
 await assert.rejects(()=>q("select public.finance_v2_owner_approve_test_payout($1,1,30000::bigint)",[id(101)]),/permission denied/);
 await assert.rejects(()=>decision(first.id,"requested",55000,"record","SIM-RECORD-001"),/invalid_withdrawal_transition/);
 assert.equal((await decision(first.id,"requested",55000,"approve")).status,"approved");
 // A new dispute blocks the entire batch; none of its receipts can be committed.
 await db.exec("reset role");await q("insert into private.fixture_review values($1)",[id(202)]);await db.exec("set role authenticated");
 await assert.rejects(()=>decision(first.id,"approved",55000,"record","SIM-RECORD-001"),/withdrawal_review_required/);
 await db.exec("reset role");assert.equal((await db.query<{n:number}>("select count(*)::integer n from private.finance_v2_test_payout_receipts")).rows[0].n,0);
 await q("delete from private.fixture_review where account_id=$1",[id(202)]);await db.exec("set role authenticated");
 assert.equal((await decision(first.id,"approved",55000,"reject")).status,"rejected");
 await actor(2);assert.equal((await overview()).eligible_minor,55000);const next=await request(55000);assert.notEqual(next.id,first.id);
 await actor(1);await decision(next.id,"requested",55000,"approve");
 const recorded=await decision(next.id,"approved",55000,"record","SIM-RECORD-002");assert.equal(recorded.status,"recorded");assert.equal(recorded.payable,false);
 assert.equal((await decision(next.id,"approved",55000,"record","SIM-RECORD-002")).id,next.id);
 await actor(2);d=await overview();assert.equal(d.eligible_minor,0);assert.equal(d.reserved_minor,0);assert.equal(d.recorded_minor,55000);
 const history=(await db.query<{d:any}>("select public.finance_v2_my_affiliate_earnings() d")).rows[0].d;assert.equal(history.rows.filter((r:any)=>r.status==="simulation_recorded").length,2);
 await db.exec("reset role");assert.equal((await db.query<{n:number}>("select count(*)::integer n from private.finance_v2_test_payout_receipts")).rows[0].n,2);
 await db.exec("set role anon");await assert.rejects(overview,/permission denied/);
 await db.exec("reset role");
 await assert.rejects(()=>db.exec(rollback),/batch_history_must_be_retained/);
 await db.exec("rollback");
 assert.equal((await db.query<{n:number}>("select count(*)::integer n from private.finance_v2_withdrawal_requests")).rows[0].n,2);
 }finally{await db.close();}
});
