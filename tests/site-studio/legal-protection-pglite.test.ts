import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const operator="11111111-1111-4111-8111-111111111111",customer="22222222-2222-4222-8222-222222222222",other="33333333-3333-4333-8333-333333333333";
const project="44444444-4444-4444-8444-444444444444",unrelated="55555555-5555-4555-8555-555555555555",draft="66666666-6666-4666-8666-666666666666";
const hash="a".repeat(64);
async function fixture(){
 const db=new PGlite() as any;
 try {
 await db.exec(`
 create role anon; create role authenticated; create role service_role;
 create schema private; create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('fixture.uid',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('aal',current_setting('fixture.aal',true))$$;
 create function private.is_active_account() returns boolean language sql stable as $$select auth.uid() is not null and current_setting('fixture.active',true)='yes'$$;
 create function private.is_active_account_for_write() returns boolean language sql as $$select private.is_active_account()$$;
 -- Simulate Testing001's historical helper that does NOT itself check MFA.
 create function private.is_platform_owner_aal2() returns boolean language sql stable as $$select auth.uid()='11111111-1111-4111-8111-111111111111'::uuid$$;
 create table public.site_projects(id uuid primary key,owner_user_id uuid not null);
 create table public.site_drafts(id uuid primary key,project_id uuid not null,owner_user_id uuid not null,revision bigint not null);
 insert into public.site_projects values ('${project}','${customer}'),('${unrelated}','${other}');
 insert into public.site_drafts values ('${draft}','${project}','${customer}',1);
 `);
 for(const file of ["policy-acceptance.sql","site-restrictions.sql","manual-complaint-register.sql","operator-review.sql","evidence-retention.sql"]){
  await db.exec(await Deno.readTextFile(new URL("../../supabase/proposals/legal-protection/"+file,import.meta.url)));
 }
 return db;
 }catch(e){await db.close();throw e;}
}
async function actor(db:any,uid:string,aal="aal2",active="yes"){
 await db.query("select set_config('fixture.uid',$1,false),set_config('fixture.aal',$2,false),set_config('fixture.active',$3,false)",[uid,aal,active]);
}
async function value(db:any,sql:string,args:unknown[]=[]){return (await db.query(sql,args)).rows[0]?.v;}
Deno.test("legal acceptance: disabled default, exact revision and identity, explicit acceptance, idempotency, private grants",async()=>{
 const db=await fixture();
 try{
 const record=(version="v1",sha=hash,accepted=true,rev=1)=>value(db,"select private.record_site_legal_acceptance_internal($1,$2,$3,$4,$5) as v",[draft,rev,version,sha,accepted]);
 const confirmed=()=>value(db,"select private.site_legal_acceptance_confirmed($1,$2,$3,1) as v",[customer,project,draft]);
 await actor(db,customer);
 assert.equal(await confirmed(),false);
 await assert.rejects(()=>record(),/site_legal_policy_not_released/);
 await db.query("insert into private.site_legal_policy_bundles values('v1',$1,now()-interval '2 days',now()-interval '1 day')",[hash]);
 await db.exec("update private.site_legal_acceptance_settings set enabled=true,current_version='v1'");
 await assert.rejects(()=>record("v1",hash,false),/site_legal_explicit_acceptance_required/);
 await assert.rejects(()=>record("v2"),/site_legal_policy_changed/);
 await assert.rejects(()=>record("v1","b".repeat(64)),/site_legal_policy_changed/);
 await assert.rejects(()=>record("v1",hash,true,2),/site_legal_draft_not_current_or_owned/);
 await actor(db,other);await assert.rejects(()=>record(),/site_legal_draft_not_current_or_owned/);
 await actor(db,customer,"aal1","no");await assert.rejects(()=>record(),/site_legal_account_required/);
 await actor(db,customer);
 const first=await record();assert.deepEqual(await record(),first);
 assert.equal(await confirmed(),true);
 assert.equal(Number(await value(db,"select count(*) as v from private.site_legal_acceptances")),1);
 await db.exec("update public.site_drafts set revision=2");
 assert.equal(await value(db,"select private.site_legal_acceptance_confirmed($1,$2,$3,2) as v",[customer,project,draft]),false);
 for(const role of ["anon","authenticated","service_role"]){
  assert.equal(await value(db,"select has_table_privilege($1,'private.site_legal_acceptances','SELECT') as v",[role]),false);
  assert.equal(await value(db,"select has_function_privilege($1,'private.record_site_legal_acceptance_internal(uuid,bigint,text,text,boolean)','EXECUTE') as v",[role]),false);
 }
 }finally{await db.close();}
});
Deno.test("complaint registration and restriction: owner MFA, independent cases, optimistic decisions and appeal lifecycle",async()=>{
 const db=await fixture();
 try{
 const register=(receipt:string)=>value(db,"select private.register_site_legal_case($1,'copyright',$2,clock_timestamp()-interval '1 minute',null) as v",[project,receipt]);
 const decide=(id:string,rev:number,action:string)=>value(db,"select private.decide_site_legal_case($1,$2,$3,'decision-ref') as v",[id,rev,action]);
 const visible=(p=project)=>value(db,"select private.site_legal_public_access_allowed($1) as v",[p]);
 await actor(db,customer);await assert.rejects(()=>register("receipt-01"),/site_legal_operator_required/);
 await actor(db,operator,"aal1");await assert.rejects(()=>register("receipt-01"),/site_legal_operator_required/);
 await actor(db,operator,"aal2","no");await assert.rejects(()=>register("receipt-01"),/site_legal_operator_required/);
 await actor(db,operator);
 const a=await register("receipt-01"),b=await register("receipt-02");
 assert.equal(await visible(),true);
 await assert.rejects(()=>decide(a,0,"start_review"),/site_legal_review_not_released/);
 await db.exec("update private.site_legal_operator_settings set enabled=true");
 await assert.rejects(()=>decide(a,0,"restrict"),/site_legal_transition_invalid/);
 await decide(a,0,"start_review");
 await assert.rejects(()=>decide(a,0,"restrict"),/site_legal_case_revision_conflict/);
 await decide(a,1,"restrict");assert.equal(await visible(),false);assert.equal(await visible(unrelated),true);
 await decide(b,0,"start_review");await decide(b,1,"restrict");
 await decide(a,2,"record_appeal");assert.equal(await visible(),false);
 await decide(a,3,"uphold");assert.equal(await visible(),false);
 await decide(a,4,"release");assert.equal(await visible(),false,"second case remains active");
 await decide(b,2,"release");assert.equal(await visible(),true);
 assert.equal(Number(await value(db,"select count(*) as v from private.site_legal_case_events")),8);
 for(const role of ["anon","authenticated","service_role"]){
  assert.equal(await value(db,"select has_function_privilege($1,'private.decide_site_legal_case(uuid,bigint,text,text)','EXECUTE') as v",[role]),false);
  assert.equal(await value(db,"select has_table_privilege($1,'private.site_legal_case_events','SELECT') as v",[role]),false);
 }
 }finally{await db.close();}
});
Deno.test("retention: separate evidence holds, closed case requirement, no customer record dependency",async()=>{
 const db=await fixture();
 try{
 await actor(db,operator);
 await db.exec("update private.site_legal_operator_settings set enabled=true");
 const c=await value(db,"select private.register_site_legal_case($1,'copyright','receipt-03',clock_timestamp()-interval '1 minute',null) as v",[project]);
 const e=await value(db,"select private.record_site_legal_evidence($1,'archive_001',$2,clock_timestamp()+interval '1 day') as v",[c,hash]);
 const candidate=()=>value(db,"select private.site_legal_evidence_disposal_candidate($1) as v",[e]);
 const h1=await value(db,"select private.place_site_legal_evidence_hold($1,'authority_001') as v",[c]);
 const h2=await value(db,"select private.place_site_legal_evidence_hold($1,'authority_002') as v",[c]);
 assert.equal(await candidate(),false);
 await db.query("select private.decide_site_legal_case($1,0,'start_review','decision-ref')",[c]);
 await db.query("select private.decide_site_legal_case($1,1,'dismiss','decision-ref')",[c]);
 assert.equal(await candidate(),false);
 // Simulate elapsed retention on a disposable fixture, not an operator capability.
 await db.query("update private.site_legal_evidence_manifest set recorded_at=clock_timestamp()-interval '2 days',retain_until=clock_timestamp()-interval '1 day' where evidence_id=$1",[e]);
 await db.query("select private.release_site_legal_evidence_hold($1,$2,'release_001')",[c,h1]);
 assert.equal(await candidate(),false);
 await db.query("select private.release_site_legal_evidence_hold($1,$2,'release_002')",[c,h2]);
 assert.equal(await candidate(),true);
 await db.query("delete from public.site_drafts where project_id=$1",[project]);
 await db.query("delete from public.site_projects where id=$1",[project]);
 assert.equal(await candidate(),true);
 assert.equal(Number(await value(db,"select count(*) as v from private.site_legal_evidence_manifest")),1);
 }finally{await db.close();}
});
