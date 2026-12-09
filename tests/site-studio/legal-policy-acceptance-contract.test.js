import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const sql=readFileSync(new URL("../../supabase/proposals/legal-protection/policy-acceptance.sql",import.meta.url),"utf8");
test("policy acceptance candidate is inert and has no exposed RPC",()=>{
 assert.match(sql,/values\(true,false\)/);
 assert.doesNotMatch(sql,/insert into private\.site_legal_policy_bundles/i);
 assert.doesNotMatch(sql,/create (?:or replace )?function public\./i);
 assert.doesNotMatch(sql,/grant execute/i);
 for(const table of ["site_legal_policy_bundles","site_legal_acceptance_settings","site_legal_acceptances"]) assert.ok(sql.includes("alter table private."+table+" enable row level security"));
});
test("acceptance binds authenticated active owner to current revision and approved hash",()=>{
 assert.match(sql,/v_owner uuid := auth\.uid\(\)/);
 assert.match(sql,/private\.is_active_account_for_write\(\)/);
 assert.match(sql,/p_accepted is distinct from true/);
 assert.match(sql,/p_version is distinct from v_version or p_sha256 is distinct from v_hash/);
 assert.match(sql,/d\.owner_user_id=v_owner and d\.revision=p_revision/);
 assert.match(sql,/on conflict\(owner_user_id,project_id,draft_id,revision,policy_version\) do nothing/);
 assert.match(sql,/b\.effective_at<=statement_timestamp\(\)/);
 assert.match(sql,/a\.policy_sha256=b\.content_sha256/);
});
test("candidate cannot mutate customer payment or publication records",()=>{
 assert.doesNotMatch(sql,/(?:insert into|update|delete from|alter table)\s+(?:public|private)\.site_(?:publications|publishing_orders|billing_accounts|versions|drafts|projects)\b/i);
 assert.match(sql,/revoke all on function private\.record_site_legal_acceptance_internal/);
});
