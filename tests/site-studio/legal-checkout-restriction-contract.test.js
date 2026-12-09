import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=name=>readFileSync(new URL("../../supabase/proposals/legal-protection/"+name,import.meta.url),"utf8");
for(const lane of ["testing001","production"]){
 test(lane+" legal checkout candidate retains fingerprints, grants and reconciliation routines",()=>{
   const sql=read(lane+"-checkout.sql");
   const rollback=read(lane+"-checkout-rollback.sql");
   const count=lane==="testing001"?7:8;
   assert.equal((sql.match(/CREATE OR REPLACE FUNCTION /g)||[]).length,count);
   assert.equal((sql.match(/legal_checkout_source_drift:/g)||[]).length,count);
   assert.equal((sql.match(/legal_checkout_acl_or_owner_changed:/g)||[]).length,count);
   assert.equal((rollback.match(/legal_checkout_rollback_drift:/g)||[]).length,count);
   assert.doesNotMatch(sql,/CREATE OR REPLACE FUNCTION (?:private|public)\.(?:.*fulfill|.*complete_site|.*reconcile|.*checkout_state)/i);
   assert.match(sql,/private\.site_legal_public_access_allowed/);
   assert.match(sql,/read committed/);
 });
}
