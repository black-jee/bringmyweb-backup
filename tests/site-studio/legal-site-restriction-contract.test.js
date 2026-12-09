import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=name=>readFileSync(new URL("../../supabase/proposals/legal-protection/"+name,import.meta.url),"utf8");
const sql=read("site-restrictions.sql");
test("restriction evidence is private and independent per case",()=>{
 assert.match(sql,/case_id uuid primary key/);
 assert.match(sql,/where r.project_id=p_project_id and r.released_at is null/);
 assert.match(sql,/where case_id=p_case_id and project_id=p_project_id and released_at is null/);
 assert.match(sql,/enable row level security/);
 assert.doesNotMatch(sql,/create function public\./i);
 assert.doesNotMatch(sql,/grant execute/i);
});
test("operator explicitly requires MFA and active owner, with target locks",()=>{
 assert.match(sql,/auth.jwt\(\)->>'aal'\) is distinct from 'aal2'/);
 assert.match(sql,/private.is_platform_owner_aal2\(\)/);
 assert.match(sql,/private.is_active_account\(\)/);
 assert.match(sql,/hashtextextended\(v_owner::text,0\)/);
 assert.match(sql,/hashtextextended\('site-test-payment:'\|\|p_project_id::text,0\)/);
});
test("visibility candidates guard both test paths and production without replacing billing",()=>{
 const a=read("testing001-visibility.sql"),b=read("production-visibility.sql");
 assert.equal((a.match(/private.site_legal_public_access_allowed\(/g)||[]).length,2);
 assert.equal((b.match(/private.site_legal_public_access_allowed\(/g)||[]).length,1);
 for(const s of [a,b])assert.match(s,/legal_visibility_source_drift/);
 for(const s of [sql,a,b])assert.doesNotMatch(s,/(?:insert into|update|delete from|alter table)\s+(?:public|private)\.site_(?:publications|publishing_orders|billing_accounts|versions|drafts|projects)\b/i);
});
