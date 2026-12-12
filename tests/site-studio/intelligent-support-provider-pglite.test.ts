import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
Deno.test("real-provider proposal gates and atomic account/global caps, ACLs and deletion",async()=>{
 const db=new PGlite() as any;
 const a="10000000-0000-4000-8000-000000000001",b="10000000-0000-4000-8000-000000000002";
 try{
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create schema private;
 create table auth.users(id uuid primary key,banned_until timestamptz,raw_app_meta_data jsonb);
 create table private.account_deletion_jobs(user_id uuid primary key);
 insert into auth.users(id) values('${a}'),('${b}');`);
 await db.exec(await Deno.readTextFile(new URL("../../supabase/proposals/intelligent-support-ai/provider-usage.sql",import.meta.url)));
 const get=async(q:string,p:unknown[]=[]) => (await db.query(q,p)).rows[0]?.v;
 const reserve=(id:string)=>get("select public.reserve_support_ai_provider_usage($1) v",[id]);
 assert.equal(await get("select has_function_privilege('authenticated','public.reserve_support_ai_provider_usage(uuid)','EXECUTE') v"),false);
 assert.equal(await get("select has_function_privilege('anon','public.reserve_support_ai_provider_usage(uuid)','EXECUTE') v"),false);
 assert.equal(await get("select has_table_privilege('service_role','private.support_ai_provider_account_usage','SELECT') v"),false);
 await db.exec("set role service_role");assert.equal(await reserve(a),false);await db.exec("reset role");
 await db.exec("update private.support_ai_provider_settings set enabled=true,eligibility_reviewed=true,privacy_reviewed=true,free_project_verified=true,account_daily=2,global_daily=3,global_minute=3");
 await db.exec("update private.support_ai_provider_settings set free_project_verified=false;set role service_role");assert.equal(await reserve(a),false);await db.exec("reset role;update private.support_ai_provider_settings set free_project_verified=true;set role service_role");assert.equal(await reserve(a),true);assert.equal(await reserve(a),true);assert.equal(await reserve(a),false);assert.equal(await reserve(b),true);assert.equal(await reserve(b),false);
 await db.exec("reset role");
 assert.equal(await get("select sum(attempts)::int v from private.support_ai_provider_account_usage"),3);
 assert.equal(await get("select sum(attempts)::int v from private.support_ai_provider_global_usage where bucket_kind='day'"),3);
 await db.exec("update private.support_ai_provider_settings set global_daily=100,global_minute=5");
 await db.query("insert into private.account_deletion_jobs values($1)",[b]);
 await db.exec("set role service_role");assert.equal(await reserve(b),false);await db.exec("reset role");
 await db.query("delete from auth.users where id=$1",[a]);assert.equal(await get("select count(*)::int v from private.support_ai_provider_account_usage where actor_id=$1",[a]),0);
 await db.exec("update private.support_ai_provider_settings set enabled=false;set role service_role");assert.equal(await reserve(b),false);
 }finally{await db.close();}
});
