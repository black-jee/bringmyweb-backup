import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {API,PREVIEW} from './preview-authenticated-policy.mjs';
import {validateRequest} from './validate-preview-qa-request.mjs';
const request={api:API,preview:PREVIEW,scope:'read_only_four_template_gallery',request_id:'fixture-123'};
test('only exact nonsecret QA request allowed',()=>{assert.equal(validateRequest(request),true);assert.equal(validateRequest({...request,scope:'read_only_four_template_previews'}),true);assert.equal(validateRequest({...request,scope:'read_only_workspace_billing_profile'}),true);assert.equal(validateRequest({...request,scope:'read_only_r2_authenticated_boundary'}),true);assert.equal(validateRequest({...request,scope:'read_only_integrated_release_candidate'}),true);for(const changed of [{preview:'https://bringmyweb-backup-msk1t3kkv-black-jee.vercel.app'},{api:'https://gttcbcmwibafbvkebhhh.supabase.co'},{preview:PREVIEW+'.evil.invalid'},{scope:'write'},{request_id:'bad'},{password:'not-permitted'}])assert.throws(()=>validateRequest({...request,...changed}));});
test('push trigger narrowly scoped and credentials protected',()=>{
 const s=readFileSync(new URL('../.github/workflows/bringmyweb-preview-authenticated.yml',import.meta.url),'utf8');
 assert.match(s,/push:\s+branches: \[preview\/ui-reconstruction-20261206\]\s+paths:\s+- '\.github\/qa\/preview-authenticated-request\.json'/);
 assert.match(s,/authenticated-gallery:\s+needs: validate-request/);
 assert.match(s,/environment: bringmyweb-preview-qa/);
 assert.ok(s.indexOf('Install browser before exposing QA credentials')<s.indexOf('BMW_QA_PASSWORD:'));
 assert.doesNotMatch(s,/\b(?:deploy|supabase db push)\b/);
 assert.equal((s.match(/BMW_QA_PASSWORD:/g)||[]).length,1);
});
