import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const read=(p:string)=>Deno.readTextFile(new URL(p,import.meta.url));
Deno.test("attribution guard rejects acquired or reserved V2 accounts and preserves legacy referral rules",async()=>{
 const db=new PGlite();
 try{
 await db.exec(`
 create schema private;create schema auth;
 create role authenticated;create role anon;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('fixture.actor',true),'')::uuid$$;
 create function private.is_active_account_for_write() returns boolean language sql as $$select auth.uid() is not null$$;
 create table auth.users(id uuid primary key,created_at timestamptz,banned_until timestamptz,raw_app_meta_data jsonb);
 create table private.account_deletion_jobs(user_id uuid);
 create table private.bmw_affiliate_program_settings(singleton boolean,enabled boolean);
 insert into private.bmw_affiliate_program_settings values(true,true);
 create table private.bmw_affiliates(id uuid primary key,owner_user_id uuid,status text,referral_code text);
 create table private.bmw_affiliate_attributions(referred_user_id uuid primary key,affiliate_id uuid,attributed_at timestamptz,expires_at timestamptz);
 create table private.commercial_test_acquisitions(account_id uuid);
 create table private.site_test_payment_orders(owner_user_id uuid,status text);
 create table private.site_test_payment_upgrade_orders(owner_user_id uuid,status text);
 create table private.site_publishing_orders(owner_user_id uuid,status text);
 create table private.bmw_affiliate_commissions(referred_user_id uuid,payment_mode text);
 create table private.bmw_test_affiliate_earnings(referred_user_id uuid);
 create table private.finance_v2_first_acquisitions(account_id uuid);
 create table private.finance_v2_orders(id uuid primary key,account_id uuid,status text);
 create table private.finance_v2_captures(order_id uuid);
 `);
 await db.exec(await read("./fixtures/finance-v2-affiliate-prior-acquisition.sql"));
 const rollback=await read("../../supabase/proposals/finance-v2-affiliate-attribution-guard-rollback.sql");
 await db.exec(rollback);
 const proposal=await read("../../supabase/proposals/finance-v2-affiliate-attribution-guard.sql");
 // The proposal checks the exact hosted function text; only adjust the fixture's
 // baseline fingerprint when the PostgreSQL formatter differs across versions.
 const baseline=(await db.query<{hash:string}>("select md5(pg_get_functiondef('private.bmw_affiliate_attribute(text)'::regprocedure)) as hash")).rows[0].hash;
 await db.exec(proposal.replace("53cc9a17dd096d91eb7afad296c89939",baseline));
 await db.exec("create function public.bmw_affiliate_attribute(p_code text) returns boolean language sql security definer set search_path='' as $$select private.bmw_affiliate_attribute(p_code)$$;revoke all on function public.bmw_affiliate_attribute(text) from public;grant execute on function public.bmw_affiliate_attribute(text) to authenticated;");
 for(let n=1;n<=20;n++)await db.query("insert into auth.users values($1,now()-($2::integer*interval '1 hour'),null,'{}')",[id(n),n===7?25:0]);
 for(const [n,u,code,status] of [[100,1,"PARTNERAAAA1","active"],[200,2,"PARTNERBBBB2","active"],[300,3,"PARTNERCCCC3","suspended"]])await db.query("insert into private.bmw_affiliates values($1,$2,$3,$4)",[id(Number(n)),id(Number(u)),status,code]);
 await db.query("insert into private.finance_v2_first_acquisitions values($1)",[id(5)]);
 for(const [order,user,status] of [[101,6,"reserved"],[102,8,"cancelled"],[103,9,"fulfilled"]])await db.query("insert into private.finance_v2_orders values($1,$2,$3)",[id(Number(order)),id(Number(user)),status]);
 await db.query("insert into private.finance_v2_captures values($1)",[id(103)]);
 await db.query("insert into private.site_test_payment_orders values($1,'paid'),($2,'pending')",[id(10),id(11)]);
 await db.query("insert into private.bmw_test_affiliate_earnings values($1)",[id(12)]);
 const attr=async(n:number,code="PARTNERAAAA1")=>{
  await db.query("select set_config('fixture.actor',$1,false)",[id(n)]);
  return (await db.query<{result:boolean}>("select public.bmw_affiliate_attribute($1) result",[code])).rows[0].result;
 };
 await db.exec("set role authenticated");
 assert.equal(await attr(4),true,"first eligible new account");
 assert.equal(await attr(4,"PARTNERBBBB2"),false,"do not overwrite existing referral");
 assert.equal(await attr(1),false,"self-referral");
 assert.equal(await attr(5),false,"V2 first acquisition");
 assert.equal(await attr(6),false,"V2 reserved order");
 assert.equal(await attr(7),false,"legacy 24 hour eligibility window");
 assert.equal(await attr(8),true,"cancelled unstarted V2 order");
 assert.equal(await attr(9),false,"V2 captured order");
 assert.equal(await attr(10),false,"legacy paid purchase");
 assert.equal(await attr(11),false,"legacy pending order");
 assert.equal(await attr(12),false,"previous commission");
 assert.equal(await attr(13,"PARTNERCCCC3"),false,"suspended affiliate");
 assert.equal(await attr(14,"bad"),false,"invalid code");
 await db.exec("reset role");
 const rows=(await db.query<{days:number;affiliate_id:string}>("select extract(epoch from expires_at-attributed_at)/86400 as days,affiliate_id from private.bmw_affiliate_attributions order by referred_user_id")).rows;
 assert.equal(rows.length,2);assert.ok(rows.every(r=>Number(r.days)===30&&r.affiliate_id===id(100)));
 await db.exec("set role anon");await assert.rejects(()=>attr(15),/permission denied/);
 await db.exec("reset role");
 await db.exec(rollback);
 assert.equal((await db.query<{hash:string}>("select md5(pg_get_functiondef('private.bmw_affiliate_attribute(text)'::regprocedure)) hash")).rows[0].hash,baseline);
 }finally{await db.close();}
});
