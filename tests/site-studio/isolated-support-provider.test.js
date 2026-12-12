import test from "node:test";
import assert from "node:assert/strict";
import {isolatedSupportProviderFlag} from "../../scripts/isolated-support-provider.mjs";
const approved={VERCEL:"1",VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"work/master-integration-20261212",VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT:"preview",VITE_SUPABASE_URL:"https://vctyqqzedytovfsayqae.supabase.co"};
test("only the unified Testing001 Vercel preview can receive the default opt-in",()=>{
 assert.equal(isolatedSupportProviderFlag(approved),"true");
 assert.equal(isolatedSupportProviderFlag({...approved,VITE_SITE_SUPPORT_PROVIDER_ENABLED:"true"}),"true");
 for(const [k,v] of Object.entries({VERCEL:"0",VERCEL_ENV:"production",VERCEL_GIT_COMMIT_REF:"main",VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT:"production",VITE_SUPABASE_URL:"https://gttcbcmwibafbvkebhhh.supabase.co",VITE_SITE_SUPPORT_PROVIDER_ENABLED:"false"})){
  assert.equal(isolatedSupportProviderFlag({...approved,[k]:v}),"false",k);
 }
 for(const key of Object.keys(approved)){const missing={...approved};delete missing[key];assert.equal(isolatedSupportProviderFlag(missing),"false",key);}
 for(const branch of ["work/intelligent-support-20261212","work/billing-ui-phase02-20261212","work/editor-guided-premium-20261212","work/landing-intelligence-20261212","work/my-sites-effortless-20261212"])assert.equal(isolatedSupportProviderFlag({...approved,VERCEL_GIT_COMMIT_REF:branch,VITE_SITE_SUPPORT_PROVIDER_ENABLED:"true"}),"false",branch);
});
