import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const sql=(path:string)=>Deno.readTextFile(new URL(path,import.meta.url));
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
Deno.test("paid second website republishes without borrowing the first website's free access",async()=>{
 const db=new PGlite();
 try{
  await db.exec(await sql("./fixtures/finance-v2-site-scoped-integration-schema.sql"));
  await db.exec("alter table public.site_versions alter column id set default gen_random_uuid(); alter table public.site_publications add primary key(project_id);");
  await db.exec(await sql("../../supabase/proposals/finance-v2-paid-republish-independent-binding.sql"));
  await db.exec("create trigger site_billing_trial_on_first_publication after insert or update of is_published,project_id,owner_user_id,version_id on public.site_publications for each row execute function private.create_site_billing_trial_on_first_publication()");
  // External legal and refund dependencies are controllable synthetic stubs.
  await db.exec("create or replace function private.site_legal_public_access_allowed(uuid) returns boolean language sql as $$ select coalesce(current_setting('fixture.legal_block',true),'')<>'yes' $$;create or replace function private.commercial_test_full_refund_read_hold(uuid,uuid,timestamptz) returns boolean language sql as $$ select coalesce(current_setting('fixture.refund_hold',true),'')='yes' $$;");
  const q=(s:string,p:unknown[]=[])=>db.query(s,p);
  const v=async(s:string,p:unknown[]=[]) => (await db.query<{value:any}>(s,p)).rows[0].value;
  const owner=id(1),project=id(12),other=id(11),draft=id(22),ver=id(32),order=id(42),plan=id(52),pkg="tpl_biostudio_v1";
  await q("select set_config('fixture.actor',$1,false)",[owner]);
  for(const [projectId,draftId,versionId,accountId] of [[11,21,31,1],[12,22,32,1],[13,23,33,2],[14,24,34,1]]){
   await q("insert into public.site_projects(id,owner_user_id,status,slug) values($1,$2,'published',$3)",[id(projectId),id(accountId),"site-"+projectId]);
   await q("insert into public.site_drafts(id,project_id,owner_user_id,revision,package_id,package_version,schema_version,document) values($1,$2,$3,2,$4,'1',1,'{}')",[id(draftId),id(projectId),id(accountId),pkg]);
   await q("insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values($1,$2,$3,1,$4,'1',1,'{}')",[id(versionId),id(projectId),id(accountId),pkg]);
  }
  // Seed publication before enabling the trigger on the existing synthetic records.
  await db.exec("alter table public.site_publications disable trigger site_billing_trial_on_first_publication");
  await q("insert into public.site_publications(project_id,version_id,owner_user_id,is_published,published_at) values($1,$2,$3,true,now()-interval '1 day')",[project,ver,owner]);
  await db.exec("alter table public.site_publications enable trigger site_billing_trial_on_first_publication");
  await q("insert into private.commercial_test_access_bindings(account_id,project_id,package_id) values($1,$2,$3)",[owner,other,pkg]);
  await q("insert into private.finance_v2_orders(id,account_id,project_id,package_id,plan_id,payment_mode,currency,amount_minor,duration_days,status) values($1,$2,$3,$4,$5,'test','INR',50000,30,'fulfilled')",[order,owner,project,pkg,plan]);
  await q("insert into private.finance_v2_provider_orders(order_id,provider_order_id,status) values($1,'order_fixture','captured')",[order]);
  await q("insert into private.finance_v2_captures(order_id,provider_order_id,provider_payment_id,amount_minor,currency,recorded_at) values($1,'order_fixture','pay_fixture',50000,'INR',now()-interval '1 day')",[order]);
  await q("insert into private.finance_v2_settlements(order_id,account_id,project_id,package_id,version_id,starts_at,expires_at,coverage_starts_at,fulfilled_at) values($1,$2,$3,$4,$5,now()-interval '1 day',now()+interval '29 days',now()-interval '1 day',now()-interval '1 day')",[order,owner,project,pkg,ver]);
  await q("insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,amount_minor,currency,pricing_version,billing_plan_id,razorpay_order_id,razorpay_payment_id,billing_period_start,billing_period_end,last_payment_at) select $1,$2,'active',50000,'INR','bmw-finance-v2-test',$3,'order_fixture','pay_fixture',starts_at,expires_at,fulfilled_at from private.finance_v2_settlements where order_id=$4",[project,owner,"fv2_"+plan.replaceAll("-",""),order]);
  const proof=()=>v("select private.finance_v2_verified_paid_republish($1,$2,$3,clock_timestamp()) as value",[owner,project,pkg]);
  assert.equal(await proof(),true);
  const before=(await q("select * from public.site_billing_accounts")).rows;
  const evidence=(await q("select * from private.finance_v2_captures")).rows;
  const publish=(d=draft,revision=2)=>q("select * from private.publish_site_version_internal($1,$2)",[d,revision]);
  await publish();
  assert.equal(await v("select max(version_number) as value from public.site_versions where project_id=$1",[project]),2);
  assert.equal(await proof(),true);
  // Unrelated review must not prevent the verified selected website republishing.
  await q("insert into private.finance_v2_orders(id,account_id,project_id,status) values($1,$2,$3,'reserved')",[id(43),owner,other]);
  await q("insert into private.finance_v2_payment_review(order_id,review_required) values($1,true)",[id(43)]);
  await publish();
  assert.equal(await v("select max(version_number) as value from public.site_versions where project_id=$1",[project]),3);
  const reject=async(pattern:RegExp,d=draft,revision=2)=>{await assert.rejects(publish(d,revision),pattern);};
  await reject(/site_draft_revision_conflict/,draft,1);
  await reject(/site_operation_not_authorized/,id(23));
  await reject(/access_account_already_bound/,id(24));
  await q("insert into private.finance_v2_payment_review(order_id,review_required) values($1,true)",[order]);
  assert.equal(await proof(),false);
  await reject(/access_account_already_bound/);
  await q("delete from private.finance_v2_payment_review where order_id=$1",[order]);
  await q("insert into private.finance_v2_pending_disputes(order_id) values($1)",[order]);
  await reject(/access_account_already_bound/);
  await q("delete from private.finance_v2_pending_disputes where order_id=$1",[order]);
  await q("insert into private.finance_v2_provider_review_observations(order_id) values($1)",[order]);
  await reject(/access_account_already_bound/);
  await q("delete from private.finance_v2_provider_review_observations where order_id=$1",[order]);
  await q("select set_config('fixture.refund_hold','yes',false)");
  await reject(/access_account_already_bound/);
  await q("select set_config('fixture.refund_hold','no',false)");
  await q("select set_config('fixture.legal_block','yes',false)");
  await reject(/site_legal_checkout_or_publication_restricted/);
  await q("select set_config('fixture.legal_block','no',false)");
  await q("update private.finance_v2_captures set amount_minor=49999 where order_id=$1",[order]);
  await reject(/access_account_already_bound/);
  await q("update private.finance_v2_captures set amount_minor=50000 where order_id=$1",[order]);
  await q("update public.site_billing_accounts set cancelled_at=now() where project_id=$1",[project]);
  await reject(/access_account_already_bound/);
  await q("update public.site_billing_accounts set cancelled_at=null where project_id=$1",[project]);
  await q("update public.site_billing_accounts set billing_period_end=now()-interval '1 hour' where project_id=$1",[project]);
  await reject(/access_account_already_bound/);
  await q("update public.site_billing_accounts b set billing_period_end=s.expires_at from private.finance_v2_settlements s where s.project_id=b.project_id and b.project_id=$1",[project]);
  assert.deepEqual((await q("select * from public.site_billing_accounts")).rows,before);
  assert.deepEqual((await q("select * from private.finance_v2_captures")).rows,evidence);
  assert.equal(await v("select max(version_number) as value from public.site_versions where project_id=$1",[project]),3);
  assert.equal(await v("select count(*)::int as value from private.site_account_trial_claims"),0);
 }finally{await db.close();}
});
