import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
const folder="supabase/production-packages/live-payment-v1/";
const review=JSON.parse(read(folder+"API-ROLE-REVIEW.json"));
const plan=JSON.parse(read(folder+"CUSTOMER-LAUNCH-ROLE-PLAN.json"));
const preflight=read("supabase/verification/production-live-closed-preflight.sql");
const roles=new Map(review.entries.map(e=>[e.sig.split("(")[0],e.role]));
const names=["create-site-live-publishing-order","verify-site-live-publishing-payment","reconcile-site-live-publishing-order","reconcile-my-site-live-publishing-order","razorpay-live-order-webhook","razorpay-live-site-publishing-webhook","create-site-live-payment-upgrade-order","verify-site-live-payment-upgrade","reconcile-site-live-payment-upgrade-order","razorpay-live-payment-upgrade-webhook"];
test("all literal Live handler RPC calls have exactly their reviewed caller role",()=>{
 let count=0;for(const name of names){const s=read("supabase/functions/"+name+"/index.ts");for(const m of s.matchAll(/(\w+)\.rpc\(\s*["']([^"']+)["']/g)){assert.ok(["admin","userClient"].includes(m[1]));assert.equal(roles.get(m[2]),m[1]==="admin"?"service_role":"authenticated",name+" "+m[2]);count++;}}
 assert.equal(count,29);
 const helper=read("supabase/functions/_shared/claimed-base-order.ts");
 for(const m of helper.matchAll(/mode === "live" \? "([^"]+)"/g)){if(m[1].includes("site_live_"))assert.equal(roles.get(m[1]),"service_role");}
});
test("customer launch role plan excludes operator-only and retired RPCs",()=>{
 assert.equal(plan.target_project,"gttcbcmwibafbvkebhhh");assert.equal(plan.status,"review_only_no_grants_no_activation");assert.equal(review.entries.length,30);assert.equal(plan.customer_role_count,12);assert.equal(plan.edge_role_count,12);
 assert.deepEqual(plan.excluded_operator_and_retired,review.entries.filter(e=>!["customer","edge_only"].includes(e.scope)).map(e=>e.sig));
 assert.equal(plan.excluded_operator_and_retired.length,6);
 assert.ok(plan.required_before_grants.includes("explicit_production_approval"));
});
test("closed hosted preflight includes all reviewed RPC signatures and no mutating SQL",()=>{
 for(const e of review.entries)assert.ok(preflight.includes("'public."+e.sig+"'"),e.sig);
 const sql=preflight.split("\n").filter(l=>!l.startsWith("--")).join("\n").replace(/'(?:''|[^'])*'/g,"''");
 assert.match(sql.trim(),/^with expected\(/i);
 assert.equal(sql.split(";").filter(s=>s.trim()).length,1);
 assert.doesNotMatch(sql,/\b(?:grant|revoke|alter|truncate|insert into|update\s+private\.|delete from|drop)\b/i);
 assert.match(sql,/select check_name,passed from checks/);
});
