import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {reportIntakeReady,reportPayload} from "../../src/site-studio/public-report-intake.js";
const config={enabled:"true",environment:"preview",supabaseUrl:"https://vctyqqzedytovfsayqae.supabase.co",siteKey:"test-site-key",allowedOrigin:"https://preview.example.test",origin:"https://preview.example.test"};
test("report intake requires explicit approved Testing001 Preview origin and public site key",()=>{
 assert.equal(reportIntakeReady(config),true);
 for(const change of [{enabled:undefined},{environment:"production"},{supabaseUrl:"https://gttcbcmwibafbvkebhhh.supabase.co"},{siteKey:""},{allowedOrigin:"https://other.example.test"},{origin:"https://other.example.test"},{allowedOrigin:"http://example.test",origin:"http://example.test"}])assert.equal(reportIntakeReady({...config,...change}),false);
});
const payload={slug:"test-site",category:"other",pagePath:"/site/test-site",description:" Example problem ",contactEmail:"",turnstileToken:"challenge"};
test("visitor payload minimizes fields and rejects invalid values",()=>{
 assert.deepEqual(reportPayload({...payload,customerId:"ignored"}),{...payload,description:"Example problem",contactEmail:null});
 for(const change of [{category:"refund"},{description:" "},{contactEmail:"not-an-email"},{pagePath:"/site/test-site?secret=value"},{pagePath:"//external.test"},{turnstileToken:""}])assert.throws(()=>reportPayload({...payload,...change}));
});
test("published pages use explicit reporting gate and only confirmed server responses show success",()=>{
 const workspace=readFileSync(new URL("../../src/site-studio/SiteStudioWorkspace.jsx",import.meta.url),"utf8");
 const form=readFileSync(new URL("../../src/site-studio/PublicWebsiteReport.jsx",import.meta.url),"utf8");
 assert.match(workspace,/reportIntakeReady\(\{enabled:import\.meta\.env\.VITE_SITE_REPORT_INTAKE_ENABLED/);
 assert.match(form,/action:"website_problem_report"/);
 assert.match(form,/client\.functions\.invoke\("submit-website-problem-report"/);
 assert.match(form,/data\?\.ok!==true/);
 assert.match(form,/lock\.current\|\|!token/);
 assert.doesNotMatch(form,/localStorage|sessionStorage|console\.log/);
});
