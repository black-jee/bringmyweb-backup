import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const sql=(path:string)=>Deno.readTextFile(new URL(path,import.meta.url));
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const receipt=(n:number)=>"fv2_"+id(n).replaceAll("-","");
Deno.test("Finance V2 webhook route verifies service identity, receipt, provider binding and legacy collision",async()=>{
 const db=new PGlite();
 try{
 await db.exec(await sql("./fixtures/finance-v2-site-scoped-integration-schema.sql"));
 await db.exec("create or replace function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('role',current_setting('fixture.role',true))$$;");
 await db.exec(await sql("../../supabase/proposals/finance-v2-service-webhook-context.sql"));
 const q=(s:string,p:unknown[]=[])=>db.query(s,p);
 const call=async(provider:string,r:string|null)=>(await db.query<{value:any}>("select public.finance_v2_service_webhook_context($1,$2) value",[provider,r])).rows[0].value;
 for(const n of [1,2,3,4]){
 await q("insert into private.finance_v2_orders(id,account_id,project_id,duration_days,amount_minor,currency,payment_mode,status) values($1,$2,$3,7,2900,'INR',$4,'reserved')",[id(n),id(10),id(20+n),n===4?"live":"test"]);
 await q("insert into private.finance_v2_provider_orders(order_id,receipt,status,provider_order_id) values($1,$2,$3,$4)",[id(n),receipt(n),n===2?"provider_unknown":"created",n===2?null:"order_fixture"+n]);
 }
 await q("select set_config('fixture.role','authenticated',false)");
 await assert.rejects(()=>call("order_fixture1",receipt(1)),/service_required/);
 await q("select set_config('fixture.role','service_role',false)");
 assert.equal((await call("order_fixture1",receipt(1))).order_id,id(1));
 assert.equal((await call("order_fixture1",null)).matched,true);
 assert.equal((await call("order_fixture2",receipt(2))).provider_order_id,null);
 assert.deepEqual(await call("order_legacy","old_receipt"),{matched:false});
 await assert.rejects(()=>call("order_missing",receipt(99)),/route_unresolved/);
 await assert.rejects(()=>call("order_missing",receipt(3)),/route_unresolved/);
 await assert.rejects(()=>call("order_fixture1",receipt(2)),/identity_conflict/);
 await assert.rejects(()=>call("order_fixture4",receipt(4)),/identity_conflict/);
 await q("insert into private.site_test_payment_orders(provider_order_id) values('order_fixture1')");
 await assert.rejects(()=>call("order_fixture1",receipt(1)),/identity_conflict/);
 const acl=(await db.query<{a:boolean;b:boolean;c:boolean}>("select has_function_privilege('anon','public.finance_v2_service_webhook_context(text,text)','execute') a,has_function_privilege('authenticated','public.finance_v2_service_webhook_context(text,text)','execute') b,has_function_privilege('service_role','public.finance_v2_service_webhook_context(text,text)','execute') c")).rows[0];
 assert.deepEqual(acl,{a:false,b:false,c:true});
 }finally{await db.close();}
});
