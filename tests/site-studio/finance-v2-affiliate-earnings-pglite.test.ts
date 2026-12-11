import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
Deno.test("Finance V2 affiliate earnings do not disclose another partner or authorize a payout",async()=>{
 const db=new PGlite();
 try{
 await db.exec(`
 create schema private;create schema auth;
 create role anon;create role authenticated;create role service_role;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('fixture.actor',true),'')::uuid$$;
 create table private.bmw_affiliate_program_settings(singleton boolean,enabled boolean);
 insert into private.bmw_affiliate_program_settings values(true,true);
 create table private.bmw_affiliates(id uuid,owner_user_id uuid,status text);
 create function private.is_active_account_for_write() returns boolean language sql as $$select auth.uid() is not null$$;
 create function private.bmw_test_affiliate_my_active() returns uuid language plpgsql security definer set search_path='' as $$declare a uuid;begin
 if not coalesce(private.is_active_account_for_write(),false) or not exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then raise exception 'test_affiliate_access_denied' using errcode='42501';end if;
 select id into a from private.bmw_affiliates where owner_user_id=auth.uid() and status='active';
 if a is null then raise exception 'test_affiliate_access_denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('bmw-affiliate:'||a::text,0));
 if not exists(select 1 from private.bmw_affiliates where id=a and status='active') then raise exception 'test_affiliate_access_denied' using errcode='42501';end if;return a;end$$;
 create table private.finance_v2_first_acquisitions(order_id uuid,account_id uuid,affiliate_id uuid,eligibility text,rate_bps integer,capture_at timestamptz);
 create table private.finance_v2_settlements(order_id uuid);
 create table private.finance_v2_commission_cost_reviews(order_id uuid,revision integer,commission_minor bigint);
 create table private.finance_v2_test_payout_receipts(order_id uuid);
 create table private.fixture_review(account_id uuid);
 create function private.finance_v2_account_payment_review(p_account uuid) returns boolean language sql as $$select exists(select 1 from private.fixture_review where account_id=p_account)$$;
 `);
 await db.exec(await Deno.readTextFile(new URL("../../supabase/proposals/finance-v2-affiliate-customer-earnings.sql",import.meta.url)));
 const q=(s:string,p:unknown[]=[])=>db.query(s,p);
 for(const [a,u,status] of [[10,1,"active"],[20,2,"active"],[30,3,"suspended"]])await q("insert into private.bmw_affiliates values($1,$2,$3)",[id(Number(a)),id(Number(u)),status]);
 for(const [order,account,affiliate,kind] of [[101,201,10,"referred"],[102,202,10,"referred"],[103,203,10,"referred"],[104,204,10,"referred"],[105,205,20,"referred"],[106,206,10,"prior_purchase"]])await q("insert into private.finance_v2_first_acquisitions values($1,$2,$3,$4,1500,now())",[id(Number(order)),id(Number(account)),id(Number(affiliate)),kind]);
 for(const n of [102,103,104,105])await q("insert into private.finance_v2_settlements values($1)",[id(n)]);
 await q("insert into private.finance_v2_commission_cost_reviews values($1,1,6000),($1,2,5500),($2,1,4000)",[id(103),id(104)]);
 await q("insert into private.finance_v2_test_payout_receipts values($1)",[id(104)]);
 await q("insert into private.fixture_review values($1)",[id(204)]);
 const get=async()=>(await db.query<{d:any}>("select public.finance_v2_my_affiliate_earnings() as d")).rows[0].d;
 await q("select set_config('fixture.actor',$1,false)",[id(1)]);
 await db.exec("set role authenticated");
 const d=await get();assert.equal(d.payable,false);assert.equal(d.mode,"test");assert.equal(d.rows.length,4);
 const byId=new Map(d.rows.map((r:any)=>[r.order_id,r]));
 assert.equal((byId.get(id(101)) as any).status,"publishing_pending");assert.equal((byId.get(id(102)) as any).status,"cost_review_pending");
 assert.equal((byId.get(id(103)) as any).commission_minor,5500);assert.equal((byId.get(id(104)) as any).status,"review_required");
 assert.equal(byId.has(id(105)),false);assert.equal(byId.has(id(106)),false);
 await q("select set_config('fixture.actor',$1,false)",[id(2)]);assert.equal((await get()).rows[0].order_id,id(105));
 await q("select set_config('fixture.actor',$1,false)",[id(3)]);await assert.rejects(get(),/test_affiliate_access_denied/);
 await db.exec("reset role;set role anon");await assert.rejects(get(),/permission denied/);
 await db.exec("reset role;set role service_role");await assert.rejects(get(),/permission denied/);
 }finally{await db.close();}
});
