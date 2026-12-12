import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const a="10000000-0000-4000-8000-000000000001", b="10000000-0000-4000-8000-000000000002", o="10000000-0000-4000-8000-000000000003";
const k=(i:number)=>"30000000-0000-4000-8000-"+String(i).padStart(12,"0");
Deno.test("bounded support telemetry retention preserves current support and active caps",async()=>{
 const db=new PGlite() as any;
 try{
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create schema private;
 create table auth.users(id uuid primary key,email text,banned_until timestamptz,raw_app_meta_data jsonb);
 create table private.account_deletion_jobs(user_id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function private.is_active_account() returns boolean language sql stable security definer as $$select exists(select 1 from auth.users u where u.id=auth.uid() and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id))$$;
 create function private.is_active_account_for_write() returns boolean language sql stable security definer as $$select private.is_active_account()$$;
 create function private.is_platform_owner_aal2() returns boolean language sql stable as $$select auth.uid()='${o}'::uuid and current_setting('request.jwt.claim.aal',true)='aal2'$$;
 create table public.site_projects(id uuid primary key,owner_user_id uuid references auth.users(id),name text,slug text);
 insert into auth.users(id,email) values('${a}','a@example.test'),('${b}','b@example.test'),('${o}','owner@example.test');`);
 await db.exec(await Deno.readTextFile(new URL("../../supabase/validation/site_studio_customer_support_proposal.sql",import.meta.url)));
 await db.exec("alter table private.site_customer_support_tickets add column test_refund_payment_id text; update private.site_customer_support_settings set enabled=true;");
 await db.exec(await Deno.readTextFile(new URL("../../supabase/proposals/intelligent-support-threads.sql",import.meta.url)));

 await db.exec(await Deno.readTextFile(new URL("../../supabase/proposals/intelligent-support-intelligence.sql",import.meta.url)));

 await db.exec(await Deno.readTextFile(new URL("../../supabase/proposals/intelligent-support-ai/usage.sql",import.meta.url)));
 await db.exec(await Deno.readTextFile(new URL("../../supabase/proposals/intelligent-support-retention.sql",import.meta.url)));
 const get=async(q:string,p:unknown[]=[]) => (await db.query(q,p)).rows[0]?.v;
 await db.exec("update private.site_customer_support_settings set threads_enabled=true,intelligence_enabled=true;set role authenticated");
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[a]);
 const ticket=await get("select public.create_my_support_ticket(null,'technical_issue','Retain ticket','Keep original message') v");
 await db.exec("reset role");
 await db.query("update private.site_customer_support_tickets set status='resolved',resolved_at=now()-interval '45 days' where id=$1",[ticket]);
 await db.query("insert into private.support_intelligence_confirmations(ticket_id,resolution_at,confirmed_at) values($1,now()-interval '45 days',now()-interval '40 days'),($1,now()-interval '50 days',now()-interval '49 days')",[ticket]);
 // Make current confirmation timestamp exactly equal to the ticket epoch.
 await db.query("update private.support_intelligence_confirmations c set resolution_at=t.resolved_at from private.site_customer_support_tickets t where c.ticket_id=t.id and c.confirmed_at>now()-interval '45 days'");
 await db.query("insert into private.support_intelligence_questions(actor_id,event_id,topic,knowledge_version,created_at) select $1,gen_random_uuid(),'edit','2026-12-12.1',now()-age from unnest(array[interval '40 days',interval '31 days',interval '1 day']) age",[a]);
 await db.query("insert into private.site_support_thread_limits values($1,now()-interval '4 days',1),($1,now(),1)",[a]);
 await db.query("insert into private.support_ai_mock_account_usage values($1,(now() at time zone 'UTC')::date-4,1),($1,(now() at time zone 'UTC')::date,1)",[a]);
 await db.exec("insert into private.support_ai_mock_global_usage values('day',now()-interval '4 days',1),('day',now(),1)");
 assert.equal(await get("select has_function_privilege('authenticated','public.purge_support_telemetry(integer)','EXECUTE') v"),false);
 await db.exec("set role service_role");await assert.rejects(get("select public.purge_support_telemetry(1001) v"),/support_retention_invalid/);
 const first=await get("select public.purge_support_telemetry(1) v");assert.deepEqual(first,{questions:1,stale_confirmations:1,thread_limits:1,account_usage:1,global_usage:1});
 const second=await get("select public.purge_support_telemetry(1) v");assert.equal(second.questions,1);assert.equal(second.stale_confirmations,0);
 const third=await get("select public.purge_support_telemetry(1) v");assert.equal(third.questions,0);
 await db.exec("reset role");
 assert.equal(await get("select count(*)::int v from private.support_intelligence_questions"),1);
 assert.equal(await get("select count(*)::int v from private.support_intelligence_confirmations"),1);
 assert.equal(await get("select count(*)::int v from private.site_support_thread_limits"),1);
 assert.equal(await get("select count(*)::int v from private.support_ai_mock_account_usage"),1);
 assert.equal(await get("select count(*)::int v from private.support_ai_mock_global_usage"),1);
 assert.equal(await get("select message v from private.site_customer_support_tickets where id=$1",[ticket]),"Keep original message");
 }finally{await db.close();}
});
