import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync(new URL("../../supabase/proposals/legal-protection/operator-review.sql",import.meta.url),"utf8");
test("operator review is disabled and private",()=>{
 assert.match(sql,/values\(true,false\)/);
 assert.match(sql,/private\.require_site_legal_operator\(\)/);
 assert.match(sql,/revoke all on function private\.decide_site_legal_case/);
 assert.doesNotMatch(sql,/create function public\./i);
 assert.doesNotMatch(sql,/grant execute/i);
});
test("a decision is bound to the registered case and project",()=>{
 assert.match(sql,/foreign key\(case_id,project_id,reason_code\)/);
 assert.match(sql,/private\.lock_site_legal_target\(v_project\)/);
 assert.match(sql,/v_case\.review_revision is distinct from p_expected_revision/);
 assert.match(sql,/private\.open_site_legal_restriction\(v_case\.case_id,v_case\.project_id,v_case\.reason_code/);
 assert.match(sql,/private\.release_site_legal_restriction\(v_case\.case_id,v_case\.project_id/);
});
test("review transitions require review before restriction and explicit release after an appeal",()=>{
 assert.match(sql,/p_status='received' and p_action='start_review' then 'reviewing'/);
 assert.match(sql,/p_status='reviewing' and p_action='restrict' then 'restricted'/);
 assert.match(sql,/p_status='restricted' and p_action='record_appeal' then 'appeal_pending'/);
 assert.match(sql,/p_status='appeal_pending' and p_action='uphold' then 'restricted'/);
 assert.match(sql,/p_status in \('restricted','appeal_pending'\) and p_action='release' then 'closed'/);
 assert.match(sql,/else null end/);
 assert.match(sql,/insert into private\.site_legal_case_events/);
 assert.doesNotMatch(sql,/(?:update|delete from|insert into)\s+(?:public|private)\.site_(?:billing_accounts|publications|versions|drafts|projects)\b/i);
});
