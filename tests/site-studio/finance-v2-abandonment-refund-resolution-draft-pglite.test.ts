import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const read=(path:string)=>Deno.readTextFile(new URL(path,import.meta.url));
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
Deno.test("fully refunded abandoned checkout may be resolved without releasing unrelated holds",async()=>{
 const db=new PGlite();
 try{
 await db.exec(await read("./fixtures/finance-v2-site-scoped-integration-schema.sql"));
 await db.exec(`
 alter table private.finance_v2_orders add primary key(id);
 alter table private.finance_v2_captures alter column recorded_at set default now(),add primary key(order_id);
 create table private.finance_v2_refunds(order_id uuid,refund_id text,amount_minor integer,provider_payment_id text,currency text,evidence_sha256 text);
 create table private.finance_v2_dispute_events(order_id uuid,event_id text);
 create table private.finance_v2_owner_review_notes(order_id uuid,revision integer,decision text,reference text,reason text,reviewed_at timestamptz,evidence_fingerprint text);
 create or replace function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('role',current_setting('fixture.role',true))$$;
 create or replace function private.finance_v2_require_owner() returns uuid language plpgsql as $$begin if auth.uid() is distinct from '00000000-0000-4000-8000-000000000099'::uuid then raise exception 'owner_required';end if;return auth.uid();end$$;
 create function private.finance_v2_record_first_acquisition(p_order uuid) returns jsonb language plpgsql as $$begin insert into private.finance_v2_first_acquisitions(order_id) values(p_order);return '{}'::jsonb;end$$;
 `);
 const rollback=await read("../../supabase/proposals/finance-v2-checkout-abandonment-draft-rollback.sql");
 await db.exec(rollback.slice(rollback.indexOf("CREATE OR REPLACE FUNCTION"),rollback.indexOf("drop function public.finance_v2_service_abandon_checkout")));
 const q=(s:string,p:unknown[]=[])=>db.query(s,p);
 const call=async(s:string,p:unknown[]=[]) => (await db.query<{v:any}>(s,p)).rows[0].v;
 let proposal=await read("../../supabase/proposals/finance-v2-checkout-abandonment-draft.sql");
 for(const m of [...proposal.matchAll(/pg_get_functiondef\('([^']+)'::regprocedure\)\) is distinct from '([a-f0-9]+)'/g)]){
  proposal=proposal.replace(m[2],await call("select md5(pg_get_functiondef($1::regprocedure)) v",[m[1]]));
 }
 await db.exec(proposal);await db.exec(rollback);await db.exec(proposal);
 for(const n of [1,2,3]){
  await q("insert into private.finance_v2_orders(id,account_id,project_id,amount_minor,currency,payment_mode,status,plan_label,duration_days,created_at) values($1,$2,$3,2900,'INR','test','reserved','Weekly',7,now())",[id(n),id(10),id(n+20)]);
  await q("insert into private.finance_v2_provider_orders(order_id,status,provider_order_id,receipt,claimed_at) values($1,$2,$3,$4,now()-interval '1 hour')",[id(n),n===3?"provider_unknown":"created",n===3?null:"order_fixture"+n,"fv2_"+id(n).replaceAll("-","")]);
 }
 await q("select set_config('fixture.role','service_role',false),set_config('fixture.actor',$1,false)",[id(10)]);
 const abandon=(n:number,owner=id(10),provider="order_fixture"+n,age=0)=>call("select public.finance_v2_service_abandon_checkout($1,$2,$3,now()-$4::integer*interval '1 second',repeat('a',64)) v",[id(n),owner,provider,age]);
 const capture=(n:number)=>call("select public.finance_v2_record_capture($1,$2,$3,2900,'INR',date_trunc('second',now()),repeat('b',64)) v",[id(n),"order_fixture"+n,"pay_fixture"+n]);
 const acl=await call("select jsonb_build_array(has_function_privilege('anon','public.finance_v2_service_abandon_checkout(uuid,uuid,text,timestamptz,text)','execute'),has_function_privilege('authenticated','public.finance_v2_service_abandon_checkout(uuid,uuid,text,timestamptz,text)','execute'),has_function_privilege('service_role','public.finance_v2_service_abandon_checkout(uuid,uuid,text,timestamptz,text)','execute')) v");
 assert.deepEqual(acl,[false,false,false]);
 await assert.rejects(()=>abandon(1,id(99)),/order_not_owned/);
 await assert.rejects(()=>abandon(1,id(10),"order_wrong"),/identity_mismatch/);
 await assert.rejects(()=>abandon(1,id(10),"order_fixture1",60),/evidence_required/);
 const abandoned=await abandon(1);assert.equal(abandoned.abandoned,true);assert.equal(abandoned.provider_cancelled,false);assert.deepEqual(await abandon(1),abandoned);
 const history=()=>call("select public.finance_v2_my_history(null) v");
 assert.equal((await history()).rows.find((x:any)=>x.id===id(1)).status,"abandoned");
 const late=await capture(1);assert.equal(late.recorded,true);assert.equal(late.affiliate_review_required,true);
 assert.equal((await capture(1)).duplicate,true);
 assert.equal(await call("select count(*)::integer v from private.finance_v2_captures"),1);
 assert.equal(await call("select count(*)::integer v from private.finance_v2_first_acquisitions"),0);
 assert.equal(await call("select private.finance_v2_account_payment_review($1) v",[id(10)]),true);
 assert.equal((await history()).rows.find((x:any)=>x.id===id(1)).status,"late_payment_review");
 assert.equal((await call("select private.finance_v2_review_case($1) v",[id(1)])).status,"provider_review");
 await assert.rejects(()=>abandon(1),/payment_already_received/);
 await assert.rejects(()=>abandon(2),/abandonment_review_required/);
 assert.equal((await capture(2)).affiliate_review_required,false);
 assert.equal(await call("select count(*)::integer v from private.finance_v2_first_acquisitions"),1);
 const resolution=await read("../../supabase/proposals/finance-v2-abandonment-refund-resolution-draft.sql");
 const resolutionRollback=await read("../../supabase/proposals/finance-v2-abandonment-refund-resolution-draft-rollback.sql");
 await db.exec(resolution);await db.exec(resolutionRollback);await db.exec(resolution);
 const token=()=>call("select private.finance_v2_abandonment_resolution_token($1) v",[id(1)]);
 const held=()=>call("select private.finance_v2_account_payment_review($1) v",[id(10)]);
 const resolve=(revision:number,t:string)=>call("select public.finance_v2_owner_abandonment_resolution($1,$2,$3,'Verified complete fictional refund') v",[id(1),revision,t]);
 assert.equal(await token(),null);
 await q("insert into private.finance_v2_refunds values($1,'rfnd_partial',1000,'pay_fixture1','INR',repeat('c',64))",[id(1)]);
 assert.equal(await token(),null);
 await q("insert into private.finance_v2_refunds values($1,'rfnd_final',1900,'pay_fixture1','INR',repeat('d',64))",[id(1)]);
 await q("insert into private.finance_v2_provider_review_observations(order_id,reason,evidence_sha256) values($1,'refund_reported',repeat('e',64))",[id(1)]);
 // Isolate the two integration dependencies in this historical fixture; actual
 // Testing001 rehearsal uses the installed refund foundation and real owner check.
 await db.exec(`
 create table private.finance_v2_refund_requests(order_id uuid,status text);
 create function private.finance_v2_refund_request_hold(p_order uuid) returns boolean language sql stable as $$select exists(select 1 from private.finance_v2_refund_requests where order_id=p_order and status in ('requested','approved'))$$;
 create function private.finance_v2_refund_release_ready() returns boolean language sql stable as $$select false$$;
 create function private.finance_v2_refund_commission_immutable() returns trigger language plpgsql as $$begin raise exception 'immutable evidence';end$$;
 `);
 await db.exec(await read("../../supabase/proposals/finance-v2-abandonment-refund-integration-followup.sql"));
 await q("insert into private.finance_v2_refund_requests values($1,'approved')",[id(1)]);
 assert.equal(await token(),null);assert.equal(await held(),true);
 await q("update private.finance_v2_refund_requests set status='processed'");
 await assert.rejects(()=>q("update private.finance_v2_checkout_abandonments set evidence_sha256=repeat('f',64) where order_id=$1",[id(1)]),/immutable evidence/);
 await db.exec(await read("../../supabase/proposals/finance-v2-owner-abandonment-target-draft.sql"));
 assert.equal(await call("select has_function_privilege('anon','public.finance_v2_owner_abandonment_target(uuid)','execute') v"),false);
 await assert.rejects(()=>call("select public.finance_v2_owner_abandonment_target($1) v",[id(3)]),/owner_required/);
 const t=await token();assert.match(t,/^[a-f0-9]{32}$/);
 const reviewData=async()=>call("select private.finance_v2_review_case($1) v",[id(1)]);
 const initial=(await reviewData()).abandonment_resolution;
 assert.deepEqual(initial,{resolved:false,revision:0,token:t});assert.equal((await reviewData()).hold_release_available,false);
 assert.equal(await held(),true);await assert.rejects(()=>resolve(0,t),/owner_required/);
 await q("select set_config('fixture.actor',$1,false)",[id(99)]);
 await assert.rejects(()=>resolve(0,"a".repeat(32)),/evidence_changed/);
 const cleared=await resolve(0,t);assert.equal(cleared.resolved,true);assert.equal(cleared.account_hold,false);assert.equal(await held(),false);
 assert.deepEqual((await reviewData()).abandonment_resolution,{resolved:true,revision:1,token:t});
 await assert.rejects(()=>q("delete from private.finance_v2_abandonment_resolutions where order_id=$1",[id(1)]),/immutable evidence/);
 await q("select set_config('fixture.actor',$1,false)",[id(10)]);
 assert.equal((await history()).rows.find((x:any)=>x.id===id(1)).status,"refunded_abandoned");
 await q("select set_config('fixture.actor',$1,false)",[id(99)]);
 await assert.rejects(()=>resolve(0,t),/revision_changed/);
 await q("insert into private.finance_v2_provider_review_observations(order_id,reason,evidence_sha256) values($1,'competing_attempt',repeat('f',64))",[id(1)]);
 assert.equal(await token(),null);assert.equal(await held(),true);
 await q("delete from private.finance_v2_provider_review_observations where reason='competing_attempt'");
 assert.equal(await held(),false);
 await q("insert into private.finance_v2_pending_disputes(order_id,event_id) values($1,'new_dispute')",[id(1)]);
 assert.equal(await token(),null);assert.equal(await held(),true);
 assert.equal((await reviewData()).abandonment_resolution.resolved,false);
 await q("select set_config('fixture.actor',$1,false)",[id(10)]);
 assert.equal((await history()).rows.find((x:any)=>x.id===id(1)).status,"late_payment_review");
 await q("select set_config('fixture.actor',$1,false)",[id(99)]);
 await q("delete from private.finance_v2_pending_disputes");
 await q("insert into private.finance_v2_payment_review(order_id,review_required) values($1,true)",[id(2)]);
 assert.equal(await held(),true);
 await assert.rejects(()=>db.exec(resolutionRollback),/resolution_history_must_be_retained/);await db.exec("rollback");
 assert.equal(await call("select count(*)::integer v from private.finance_v2_abandonment_resolutions"),1);
 assert.equal(await call("select has_table_privilege('authenticated','private.finance_v2_abandonment_resolutions','select') v"),false);

 assert.equal(await call("select count(*)::integer v from private.finance_v2_checkout_abandonments"),1);
 }finally{await db.close();}
});
