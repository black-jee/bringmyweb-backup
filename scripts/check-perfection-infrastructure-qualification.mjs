// Separate infrastructure qualification; never marks combined coverage ready.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
const git=(...a)=>execFileSync("git",a,{encoding:"utf8"}).trim();
const json=p=>JSON.parse(readFileSync(p,"utf8"));
const base="3e3245d2653f50a6c4b1d4c8552e5604b2a827b2";
const branch="work/perfection-combined-validation-20261212",repo="black-jee/bringmyweb-backup";
const manual=".github/workflows/manual-validation.yml",canonical=".github/workflows/perfection-combined-validation.yml";
const env=process.env;
assert.equal(env.GITHUB_ACTIONS,"true");
assert.equal(env.GITHUB_EVENT_NAME,"workflow_dispatch");
assert.equal(env.GITHUB_REPOSITORY,repo);
assert.equal(env.GITHUB_REF_NAME,branch);
assert.equal(env.GITHUB_REF,"refs/heads/"+branch);
assert.equal(env.GITHUB_WORKFLOW_REF,repo+"/"+manual+"@refs/heads/"+branch);
assert.match(env.EXPECTED_SHA||"",/^[0-9a-f]{40}$/);
assert.equal(git("rev-parse","HEAD"),env.EXPECTED_SHA);
assert.equal(env.GITHUB_SHA,env.EXPECTED_SHA);
assert.equal(env.GITHUB_WORKFLOW_SHA,env.EXPECTED_SHA);
assert.ok(env.GITHUB_EVENT_PATH);
const event=json(env.GITHUB_EVENT_PATH);
assert.equal(event.inputs?.mode,"infrastructure");
assert.equal(event.inputs?.expected_sha,env.EXPECTED_SHA);
const pinned={
 [manual]:"e2c539e7fb0b194aaf0c596966b944faf0442532",
 [canonical]:"e2c539e7fb0b194aaf0c596966b944faf0442532",
 "docs/release/perfection-combined-candidate.json":"681b05a7e7918019c5cff5c152389fbd186aad4d",
 "docs/release/perfection-combined-coverage.json":"78fcad095081fbd5b1846d79cb59985d02f3bfe3",
 "scripts/check-perfection-combined-candidate.mjs":"6095fe419997e295c3d27aa5e032e55711c5c56d",
 "scripts/run-perfection-infrastructure-qualification.sh":"d746bdcfb8402effe7e18151e1df8b6e16491a24",
 "scripts/run-combined-browser-offline.sh":"e4871894a285323c7b3751910c106d853faed17a",
 "scripts/run-combined-postgres-offline.sh":"48142c6c94c2786c5c05972f9826c8ae6ff6113a",
 "scripts/combined-local-psql.py":"9c5db338484a0aa6ec17f0ff33b407543f2cd400",
 "scripts/cache-combined-deno.mjs":"20c3caa97b2ae621e08eacb5548f79d8182e57fd",
 "vercel.json":"ad42c8d3dddd4ddd32a20958388b4aa417c65ec5"
};
for(const [path,sha] of Object.entries(pinned))assert.equal(git("rev-parse","HEAD:"+path),sha,path);
assert.equal(readFileSync(manual,"utf8"),readFileSync(canonical,"utf8"));
const m=json("docs/release/perfection-combined-candidate.json");
assert.equal(m.branch,branch);
assert.equal(m.files.length,53);
assert.equal(m.files.filter(f=>f.status==="scoped-validated").length,42);
assert.equal(m.files.filter(f=>f.status==="provisional").length,11);
assert.equal(m.review_only.length,4);
assert.equal(new Set([...m.files,...m.review_only].map(f=>f.path)).size,57);
for(const f of m.files)assert.equal(git("rev-parse","HEAD:"+f.path),f.blob,f.path);
for(const f of m.review_only){assert.equal(f.install,false);assert.equal(git("rev-parse","HEAD:"+f.path),f.candidate_blob,f.path);}
assert.equal(json("vercel.json").git.deploymentEnabled[branch],false);
const coverage=json("docs/release/perfection-combined-coverage.json");
assert.equal(coverage.status,"blocked_pending_runner_review");
assert.equal(coverage.network_isolation.state,"runtime_prepared_review_pending");
assert.equal(coverage.dispatch_registration.state,"prepared_pending_independent_review");
assert.equal(coverage.dispatch_registration.workflow_id,435020170);
assert.equal(coverage.dispatch_registration.workflow_blob,pinned[manual]);
assert.equal(coverage.infrastructure_qualification.state,"prepared_not_approved");
assert.deepEqual(coverage.required_before_dispatch.map(g=>g.id).sort(),["AUTH-SDK","COMBINED-ROLE","MATRIX","PUBLIC-FORM"]);
assert.ok(coverage.required_before_dispatch.every(g=>g.state!=="reviewed_ready"));
const changed=git("diff","--name-only",base,"HEAD").split("\n").filter(Boolean).sort();
assert.deepEqual(changed,[manual,canonical,"scripts/check-perfection-combined-candidate.mjs","scripts/check-perfection-infrastructure-qualification.mjs","scripts/run-perfection-infrastructure-qualification.sh","docs/release/perfection-combined-coverage.json","docs/release/perfection-combined-validation-plan.md"].sort());
assert.equal(git("status","--porcelain"),"");
console.log("Exact infrastructure-only preflight passed. All combined gates remain blocked.");
