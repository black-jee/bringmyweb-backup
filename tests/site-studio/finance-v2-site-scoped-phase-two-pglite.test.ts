import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const sql=(path:string)=>Deno.readTextFile(new URL(path,import.meta.url));
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
Deno.test("independent V2 checkout for ordinary open orders; same-site, first discount and uncertain money remain fenced",async()=>{
 const db=new PGlite();
 try{
 await db.exec(await sql("./fixtures/finance-v2-site-scoped-integration-schema.sql"));
 await db.exec("insert into private.finance_v2_checkout_release(singleton,enabled,legacy_new_orders_retired) values(true,true,true); insert into private.site_test_payment_lane_settings(singleton,enabled) values(true,true)");
 await db.exec(await sql("../../supabase/proposals/finance-v2-site-scoped-checkout-phase-one.sql"));
 await db.exec(`
 alter table private.finance_v2_orders alter column id set default gen_random_uuid(),alter column status set default 'reserved',alter column payment_mode set default 'test',alter column currency set default 'INR',alter column created_at set default now();
 create unique index finance_v2_one_open_order on private.finance_v2_orders(account_id) where status='reserved';
 create function private.site_preview_publishing_release_ready() returns boolean language sql as $$select true$$;
 create function private.site_studio_schema_installation_ready() returns boolean language sql as $$select true$$;
 create function private.finance_v2_bind_legacy_order(uuid,uuid) returns void language plpgsql as $$begin return;end$$;
 create function private.finance_v2_freeze_affiliate(uuid,uuid) returns void language plpgsql as $$begin return;end$$;
 `);
 const rollback=await sql("../../supabase/proposals/finance-v2-site-scoped-checkout-phase-two-rollback.sql");
 await db.exec(rollback.slice(rollback.indexOf("CREATE OR REPLACE FUNCTION"),rollback.indexOf("drop function private.finance_v2_other_checkout_blocks")));
 const query=(s:string,p:unknown[]=[])=>db.query(s,p);
 const call=async(s:string,p:unknown[]=[]) => (await db.query<{value:any}>(s,p)).rows[0].value;
 let forward=await sql("../../supabase/proposals/finance-v2-site-scoped-checkout-phase-two.sql");
 for(const m of [...forward.matchAll(/pg_get_functiondef\('([^']+)'::regprocedure\)\) is distinct from '([a-f0-9]{32})'/g)]){
  const hash=await call("select md5(pg_get_functiondef($1::regprocedure)) as value",[m[1]]);
  forward=forward.replace(m[2],hash);
 }
 const actor=async(n:number)=>query("select set_config('fixture.actor',$1,false)",[id(n)]);
 for(const [p,d,u] of [[11,21,1],[12,22,1],[13,23,1],[14,24,2],[15,25,2]]){
  await query("insert into public.site_projects(id,owner_user_id,status) values($1,$2,'draft')",[id(p),id(u)]);
  await query("insert into public.site_drafts(id,project_id,owner_user_id,revision,package_id,package_version,schema_version) values($1,$2,$3,1,'tpl_skillbridge_education_v1','1',1)",[id(d),id(p),id(u)]);
 }
 await db.exec("insert into public.site_package_releases(package_id,package_version,schema_version,is_active) values('tpl_skillbridge_education_v1','1',1,true)");
 await query("insert into private.finance_v2_plans(id,package_id) values($1,'tpl_skillbridge_education_v1'),($2,'tpl_skillbridge_education_v1')",[id(31),id(32)]);
 await query("insert into private.finance_v2_plan_revisions(plan_id,revision,label,days,amount_minor,first_amount_minor,enabled,affiliate_bps) values($1,1,'Weekly',7,4900,null,true,1500),($2,1,'Monthly',30,14900,11900,true,1500)",[id(31),id(32)]);
 await actor(1);
 const state=async(d:number)=>call("select public.finance_v2_publish_state($1) as value",[id(d)]);
 const reserve=async(d:number,p:number,amount:number,request:number)=>call("select public.finance_v2_reserve_order($1,$2,1,$3,1,$4) as value",[id(d),id(p),amount,id(request)]);
 const first=await reserve(21,31,4900,41);
 await query("insert into private.finance_v2_provider_orders(order_id,status,provider_order_id) values($1,'created','order_fixture_a')",[first.id]);
 assert.equal((await state(22)).block,"other_checkout");
 const before=(await query("select * from private.finance_v2_orders")).rows;
 await db.exec(forward);
 assert.deepEqual((await query("select * from private.finance_v2_orders")).rows,before);
 assert.equal((await state(22)).block,null);
 assert.equal((await state(22)).payment_enabled,true);
 assert.equal((await state(22)).plans.find((p:any)=>p.plan_id===id(32)).amount_minor,14900);
 const second=await reserve(22,32,14900,42);
 assert.notEqual(first.id,second.id);
 assert.equal(second.project_id,id(12));
 assert.equal((await state(21)).order.id,first.id);
 assert.equal((await state(22)).order.id,second.id);
 assert.equal((await reserve(22,32,14900,42)).id,second.id);
 await assert.rejects(()=>reserve(22,32,14900,43),/finance_v2_existing_order/);
 await assert.rejects(()=>reserve(24,31,4900,44),/draft_not_owned/);
 await assert.rejects(()=>db.exec(rollback),/phase_two_rollback_requires_resolution/);
 await db.exec("rollback");
 await query("update private.finance_v2_provider_orders set status='provider_unknown' where order_id=$1",[first.id]);
 assert.equal((await state(23)).block,"other_checkout");
 await assert.rejects(()=>reserve(23,31,4900,45),/finance_v2_existing_order/);
 await query("update private.finance_v2_provider_orders set status='created' where order_id=$1",[first.id]);
 await query("insert into private.finance_v2_captures(order_id) values($1)",[first.id]);
 assert.equal((await state(23)).block,"other_checkout");
 await query("update private.finance_v2_orders set status='fulfilled' where id=$1",[first.id]);
 await query("insert into private.finance_v2_first_acquisitions(account_id,order_id) values($1,$2)",[id(1),first.id]);
 assert.equal((await state(23)).block,null);
 await actor(2);
 assert.equal((await state(24)).plans.find((p:any)=>p.plan_id===id(32)).amount_minor,11900);
 const discounted=await reserve(24,32,11900,46);
 assert.equal(discounted.price_reason,"first_purchase");
 assert.equal((await state(25)).block,"other_checkout");
 await assert.rejects(()=>reserve(25,31,4900,47),/finance_v2_existing_order/);
 await query("update private.finance_v2_orders set status='cancelled' where id=$1",[discounted.id]);
 assert.equal((await state(25)).block,null);
 assert.equal((await state(25)).plans.find((p:any)=>p.plan_id===id(32)).amount_minor,11900);
 await db.exec(rollback);
 assert.equal((await call("select to_regclass('private.finance_v2_one_open_order') is not null as value")),true);
 assert.equal((await query("select count(*) as n from private.finance_v2_captures")).rows.length,1);
 }finally{await db.close();}
});
