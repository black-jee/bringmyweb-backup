import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
const json=p=>JSON.parse(readFileSync(p,"utf8"));
const jsonFromGit=ref=>JSON.parse(git("show",ref));
const git=(...args)=>execFileSync("git",args,{encoding:"utf8"}).trim();
const m=json("docs/release/perfection-combined-candidate.json");
assert.equal(process.env.GITHUB_ACTIONS,"true");
assert.equal(process.env.GITHUB_EVENT_NAME,"workflow_dispatch","Only an explicitly dispatched validation may run");
assert.equal(process.env.GITHUB_REF_NAME,m.branch);
assert.match(process.env.EXPECTED_SHA||"",/^[0-9a-f]{40}$/);
assert.equal(git("rev-parse","HEAD"),process.env.EXPECTED_SHA);
assert.equal(process.env.GITHUB_SHA,process.env.EXPECTED_SHA,"Dispatch event SHA differs from approved candidate");
assert.equal(process.env.GITHUB_REF,"refs/heads/"+m.branch,"Dispatch must use the exact isolated branch");
assert.equal(m.files.length,53);assert.equal(m.files.filter(x=>x.status==="scoped-validated").length,42);
assert.equal(m.review_only.length,4);
assert.equal(m.files.filter(x=>x.status==="provisional").length,11);
assert.equal(new Set([...m.files,...m.review_only].map(f=>f.path)).size,57,"Duplicate protected paths");
for(const f of m.files)assert.equal(git("rev-parse","HEAD:"+f.path),f.blob,f.path);
for(const f of m.review_only){assert.equal(f.install,false);assert.equal(git("rev-parse","HEAD:"+f.path),f.candidate_blob,f.path);}
const cfg=json("vercel.json").git.deploymentEnabled;
assert.equal(cfg[m.branch],false);
assert.equal(Object.entries(cfg).filter(([k,v])=>k.startsWith("work/perfection-")&&v===false).length,11);
const allowed=new Set(["tests/security-postgres/perfection-combined-financial-upgrade-activation.sql","tests/security-postgres/perfection-combined-publication-write-proofs.sql","docs/release/perfection-combined-publication-catalog.json","tests/security-postgres/perfection-combined-financial-intent-acquisition.sql","tests/security-postgres/perfection-combined-financial-parents.sql","tests/security-postgres/perfection-combined-financial-write-guards.sql","docs/release/perfection-combined-financial-trigger-bodies.json","scripts/combined-local-psql.py","tests/security-postgres/perfection-combined-financial-constraints.sql","docs/release/perfection-combined-financial-catalog.json","tests/security-postgres/perfection-combined-capture-refund-proofs.sql","scripts/run-combined-postgres-offline.sh","tests/combined-browser/affiliate-manual-owner-fixture.jsx","tests/combined-browser/affiliate-manual-owner.html","tests/combined-browser/affiliate-manual-owner.mjs","tests/security-postgres/perfection-combined-trial-pass-proofs.sql","tests/combined-browser/finance-review-fixture.jsx","tests/combined-browser/finance-review.html","tests/combined-browser/finance-review.mjs","tests/combined-browser/growth-finance-fixture.jsx","tests/combined-browser/growth-finance.html","tests/combined-browser/growth-finance.mjs","scripts/cache-combined-deno.mjs","tests/security-postgres/perfection-combined-structured-rpc.sql","tests/combined-browser/preview-zero-write.jsx","tests/combined-browser/preview-zero-write.html","tests/combined-browser/preview-zero-write.mjs","tests/combined-browser/auth-captcha.mjs","scripts/run-combined-browser-offline.sh","tests/security-postgres/perfection-combined-catalog-roles.sql","tests/combined-browser/owner-nested-fixture.jsx","tests/combined-browser/owner-nested.html","tests/combined-browser/owner-nested.mjs","tests/combined-browser/signed-in-inbox.mjs","tests/combined-browser/auth-sdk.mjs","tests/combined-browser/public-renderer.mjs","tests/security-postgres/perfection-combined-support-rpcs.sql",...m.files.map(x=>x.path),...m.review_only.map(x=>x.path),"vercel.json","docs/release/perfection-combined-candidate.json","docs/release/perfection-combined-coverage.json","docs/release/perfection-combined-validation-plan.md","scripts/check-perfection-combined-candidate.mjs",".github/workflows/perfection-combined-validation.yml",".github/workflows/manual-validation.yml","scripts/check-perfection-infrastructure-qualification.mjs","scripts/run-perfection-infrastructure-qualification.sh","tests/creative-studio-browser/settled-colours.mjs","tests/owner-perfection-browser/run-settled-acceptance.mjs"]);
for(const path of git("diff","--name-only",m.base,"HEAD").split("\n"))assert.ok(allowed.has(path),"Unexpected path "+path);
// Independently audit the captured financial source inventory, not a runtime
// claim. Keep this check separate from coverage/registration/isolation approval.
const catalog=json("docs/release/perfection-combined-financial-catalog.json");
const bodies=json("docs/release/perfection-combined-financial-trigger-bodies.json");
const sqlNames=["financial-constraints","financial-parents","financial-write-guards","financial-intent-acquisition","financial-upgrade-activation","capture-refund-proofs","trial-pass-proofs","structured-rpc","catalog-roles"];
const sql=Object.fromEntries(sqlNames.map(name=>[name,readFileSync("tests/security-postgres/perfection-combined-"+name+".sql","utf8")]));
const normalize=value=>value.trim().replace(/;$/,"").replace(/\s+/g," ");
const triggerLines=sqlNames.slice(0,5).flatMap(name=>sql[name].split("\n").filter(line=>/^CREATE (CONSTRAINT )?TRIGGER /i.test(line.trim())).map(normalize));
assert.equal(catalog.triggers.length,52);
assert.equal(new Set(catalog.triggers.map(t=>t.relation+":"+t.name)).size,52);
for(const t of catalog.triggers)assert.equal(triggerLines.filter(line=>line===normalize(t.definition)).length,1,"Missing or duplicated exact trigger: "+t.name);
assert.equal(catalog.constraints.length,193);
const tableConstraints=catalog.constraints.filter(c=>c.type!=="t");
assert.equal(tableConstraints.length,188);
assert.equal(new Set(tableConstraints.map(c=>c.relation+":"+c.name)).size,188);
const constraintLines=sqlNames.slice(0,2).flatMap(name=>sql[name].split("\n")).map(normalize);
for(const c of tableConstraints){
 const prefixes=["ALTER TABLE private."+c.relation+" ADD CONSTRAINT "+c.name+" ","ALTER TABLE private."+c.relation+' ADD CONSTRAINT "'+c.name+'" ','ALTER TABLE private."'+c.relation+'" ADD CONSTRAINT "'+c.name+'" ','ALTER TABLE private."'+c.relation+'" ADD CONSTRAINT '+c.name+" "];
 assert.ok(constraintLines.some(line=>prefixes.some(prefix=>line.slice(0,prefix.length).toLowerCase()===prefix.toLowerCase()&&line.slice(prefix.length)===normalize(c.definition))),"Missing exact table constraint: "+c.name);
}
assert.equal(catalog.constraints.filter(c=>c.type==="t").length,5);
assert.equal(catalog.replay.external_foreign_keys_pending.length,12);
for(const fk of catalog.replay.external_foreign_keys_pending)assert.ok(tableConstraints.some(c=>c.relation===fk.relation&&c.name===fk.name&&c.type==="f"),"Missing scoped external FK: "+fk.name);
assert.equal(bodies.unattached.length,0);
assert.equal(bodies.functions.length,30);assert.equal(bodies.helper_functions.length,11);
for(const f of [...bodies.functions,...bodies.helper_functions])assert.ok(Object.values(sql).some(source=>source.includes(f.definition.trim())),"Missing captured function body: "+f.name);
assert.equal(bodies.constraint_helper_functions?.length,1,"Missing constraint dependency capture");
const exceptionPrice=bodies.constraint_helper_functions[0];
assert.equal(exceptionPrice.name,"commercial_test_exception_price");
assert.equal(exceptionPrice.acl,"{postgres=X/postgres}");
assert.equal(exceptionPrice.required_by,"commercial_test_exception_offers_check2");
assert.ok(sql["financial-write-guards"].includes(exceptionPrice.definition.trim()),"Missing exact constraint helper body");
assert.ok(sql["financial-write-guards"].indexOf(exceptionPrice.definition.trim())<sql["financial-write-guards"].indexOf('add constraint "commercial_test_exception_offers_check2"'),"Constraint helper must exist before CHECK");
const reservationIndex="CREATE UNIQUE INDEX commercial_test_one_reservation ON private.commercial_test_reservations USING btree (account_id) WHERE (status = 'reserved'::text);";
for(const name of ["financial-write-guards","financial-intent-acquisition"])assert.ok(sql[name].includes(reservationIndex),"Missing exact reservation uniqueness: "+name);
assert.ok(sql["financial-write-guards"].includes("as bmw_quote_replay_ddl from statements\n\\gset"),"Missing phase DDL capture");
assert.ok(sql["financial-upgrade-activation"].includes(":'bmw_quote_replay_ddl'::jsonb"),"Missing simultaneous catalog restoration");
assert.ok(sql["financial-upgrade-activation"].includes("$simultaneous_financial_catalog$"),"Missing simultaneous trigger/authorization assertions");
const includeEdges=[["catalog-roles","structured-rpc"],["catalog-roles","trial-pass-proofs"],["trial-pass-proofs","capture-refund-proofs"],["capture-refund-proofs","financial-constraints"],["financial-constraints","financial-parents"],["financial-constraints","financial-write-guards"],["financial-constraints","financial-intent-acquisition"],["financial-intent-acquisition","financial-upgrade-activation"]];
for(const [parent,child] of includeEdges)assert.ok(sql[parent].split("\n").some(line=>line.trim()==="\\ir perfection-combined-"+child+".sql"),"Missing replay include: "+parent+" -> "+child);
const workflow=readFileSync(".github/workflows/perfection-combined-validation.yml","utf8");
for(const name of sqlNames)assert.ok(workflow.includes("docker cp tests/security-postgres/perfection-combined-"+name+".sql "),"Missing offline workflow staging: "+name);
// Additional publication write replay: exact source capture, independent of the frozen 52-trigger inventory.
const pubPath="tests/security-postgres/perfection-combined-publication-write-proofs.sql";
const pubCatalogPath="docs/release/perfection-combined-publication-catalog.json";
const pubSql=readFileSync(pubPath,"utf8"),pub=json(pubCatalogPath);
assert.equal(pub.missing.length,0);assert.equal(pub.ambiguous.length,0);assert.equal(pub.remaining.length,0);
const pubDefs=Object.values(pub.captures).filter(x=>x.kind==="function");
assert.equal(pubDefs.length,9);
const parentDefs=[...new Map(pub.parent_triggers.filter(x=>!["finance_v2_guard_legacy_initiation","commercial_test_immutable_evidence"].includes(x.proname)).map(x=>[x.proname,x.fn])).values()];
assert.equal(parentDefs.length,5);
for(const body of [...pubDefs.map(x=>x.definition),...parentDefs])assert.ok(pubSql.includes(body.trim()),"Missing installed publication/helper body");
const pubViews=Object.values(pub.captures).filter(x=>x.kind==="view");
assert.equal(pubViews.length,2);
for(const view of pubViews)assert.ok(pubSql.includes(view.definition.trim()),"Missing exact publication read view");
assert.equal(pub.publication_triggers.length,2);
assert.equal(pub.replay_scope.installed_attached_triggers.length,14);
for(const t of pub.replay_scope.installed_attached_triggers)assert.equal(pubSql.split("\n").filter(l=>l.trim()===t+";").length,1,"Missing or duplicate publication attachment");
assert.ok(sql["financial-upgrade-activation"].includes("\\ir perfection-combined-publication-write-proofs.sql"));
assert.ok(workflow.includes("docker cp "+pubPath+" "));
assert.ok(pubSql.includes("rollback to savepoint publication_write_proofs;"));
assert.ok(pubSql.includes("EXACT_PUBLICATION_TRIAL_LEGAL_AND_PASS_WRITE_PROOFS_PASSED"));
const exactPreparationBlobs={
 [pubPath]:"683e10449e5b490f3f39a7c43dc0b1af18787ff1",
 [pubCatalogPath]:"56f3643f4cb463ca56bde5809ef89b5dfa730a18",
 "tests/security-postgres/perfection-combined-financial-upgrade-activation.sql":"e5d5f76b7f3d383be23ff1d4336e892a3265af92",
 "tests/combined-browser/signed-in-inbox.mjs":"93f971103a8b510b0df6c85ca8463d5059b272fb",
 "tests/combined-browser/public-renderer.mjs":"00702eae6c63a386a4e57a9b244f120a43db94c1"
};
for(const [path,hash] of Object.entries(exactPreparationBlobs))assert.equal(git("rev-parse","HEAD:"+path),hash,"Unreviewed preparation source "+path);
assert.equal(git("status","--porcelain"),"","Dirty candidate checkout");
const coverage=json("docs/release/perfection-combined-coverage.json");
assert.equal(coverage.status,"ready_for_dispatch","Coverage not ready; do not consume CI minutes");
assert.ok(Array.isArray(coverage.required_before_dispatch),"Required gate list missing");
assert.deepEqual(coverage.required_before_dispatch.map(x=>x.id).sort(),["AUTH-SDK","COMBINED-ROLE","MATRIX","PUBLIC-FORM"],"Missing, duplicate or unexpected mandatory gates");
assert.ok(coverage.required_before_dispatch.every(x=>x.state==="reviewed_ready"),"Open required coverage gates");
assert.equal(coverage.network_isolation?.state,"reviewed_ready","Network isolation review incomplete");
// Owner-approved phase separation. Ready for controlled execution is NOT acceptance.
const frozen=jsonFromGit("8e90cc4c532d09db5ad28705273444ed02cf76ad:docs/release/perfection-combined-coverage.json");
const mandatory=g=>g.map(({id,requirement,paths})=>({id,requirement,paths}));
assert.deepEqual(mandatory(coverage.required_before_dispatch),mandatory(frozen.required_before_dispatch),"Original mandatory requirements changed");
assert.deepEqual(coverage.separate_hosted_gates,frozen.separate_hosted_gates,"Hosted release gates changed");
assert.equal(coverage.master_readiness_review.state,"reviewed_ready_for_execution");
const acceptance=coverage.post_execution_acceptance;
assert.equal(acceptance?.state,"pending_actual_acceptance");
assert.equal(acceptance.release_authorized,false);
assert.deepEqual(mandatory(acceptance.required),mandatory(frozen.required_before_dispatch),"Original acceptance requirements missing");
assert.ok(acceptance.required.every(g=>g.state==="pending_execution"),"Premature application acceptance");
assert.deepEqual(acceptance.separate_hosted_gates,frozen.separate_hosted_gates);
assert.deepEqual(acceptance.additional_required.map(g=>g.id).sort(),["EXACT-TARGET-PARITY","RENDERED-MATRIX-REVIEW","RUNTIME-EACH-JOB"]);
assert.ok(acceptance.additional_required.every(g=>g.state==="pending_evidence"),"Premature additional acceptance");
const qualification=coverage.infrastructure_qualification;
assert.equal(qualification.state,"completed_passed_no_retry_authorized");
assert.equal(qualification.execution.repository,"black-jee/bringmyweb-backup");
assert.equal(qualification.execution.source_sha,"fc0f7d0ea734ccee44df2a594809d85b9e81cf48");
assert.equal(qualification.execution.workflow_id,435020170);
assert.equal(qualification.execution.run_id,49025799264);
assert.equal(qualification.execution.job_id,150797873767);
assert.equal(qualification.execution.attempt,1);
assert.equal(qualification.execution.conclusion,"success");
assert.equal(qualification.execution.primary_steps,"8/8");
assert.equal(qualification.execution.combined_jobs,"6/6 skipped");
const qualified="fc0f7d0ea734ccee44df2a594809d85b9e81cf48";
for(const path of ["scripts/run-combined-browser-offline.sh","scripts/run-combined-postgres-offline.sh","scripts/combined-local-psql.py","scripts/cache-combined-deno.mjs","package.json","package-lock.json","vercel.json","scripts/check-perfection-infrastructure-qualification.mjs","scripts/run-perfection-infrastructure-qualification.sh"])assert.equal(git("rev-parse","HEAD:"+path),git("rev-parse",qualified+":"+path),"Qualification prerequisite drift: "+path);
// Only one additional disposable SQL staging operation is permitted in the
// qualified workflow. Original six combined jobs and qualification mode remain intact.
const qualifiedWorkflow=git("show",qualified+":.github/workflows/perfection-combined-validation.yml");
assert.equal(workflow.replace("          docker cp tests/security-postgres/perfection-combined-publication-write-proofs.sql \"$PG_CONTAINER\":/tmp/perfection-combined-publication-write-proofs.sql\n","").trimEnd(),qualifiedWorkflow.trimEnd(),"Qualified workflow execution boundaries changed");
const dispatch=coverage.dispatch_registration;
assert.equal(dispatch?.state,"reviewed_ready","Dispatch registration not independently approved");
assert.equal(dispatch.repository,"black-jee/bringmyweb-backup","Wrong approved validation repository");
assert.equal(dispatch.workflow_id,435020170,"Wrong registered workflow ID");
assert.equal(process.env.GITHUB_REPOSITORY,dispatch.repository,"Wrong validation repository");
assert.equal(dispatch.workflow_path,".github/workflows/manual-validation.yml","Wrong registered workflow path");
assert.equal(dispatch.source_workflow_path,".github/workflows/perfection-combined-validation.yml","Wrong canonical workflow path");
assert.equal(dispatch.workflow_blob,"1b5791e19ac43490da897c8fc9b4d2c5b0391b62","Unreviewed workflow blob");
assert.equal(git("rev-parse","HEAD:"+dispatch.source_workflow_path),dispatch.workflow_blob,"Canonical workflow blob changed");
assert.equal(git("rev-parse","HEAD:"+dispatch.workflow_path),dispatch.workflow_blob,"Registered workflow blob changed");
assert.equal(readFileSync(dispatch.workflow_path,"utf8"),workflow,"Registered workflow bytes differ");
assert.equal(process.env.GITHUB_WORKFLOW_REF,dispatch.repository+"/"+dispatch.workflow_path+"@refs/heads/"+m.branch,"Wrong approved workflow/ref");
assert.equal(process.env.GITHUB_WORKFLOW_SHA,process.env.EXPECTED_SHA,"Workflow SHA differs from approved candidate");
assert.ok(process.env.GITHUB_EVENT_PATH,"Dispatch event payload missing");
assert.equal(json(process.env.GITHUB_EVENT_PATH).inputs?.expected_sha,process.env.EXPECTED_SHA,"Dispatch input differs from approved SHA");
assert.equal(json(process.env.GITHUB_EVENT_PATH).inputs?.mode,"combined","Combined validation requires exact combined mode");
console.log("Exact candidate preflight passed; no deployment.");
