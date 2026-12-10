import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=p=>readFileSync(new URL("../../src/site-studio/"+p,import.meta.url),"utf8");
test("financial owner sections require separate elevated session verification",()=>{
 const app=source("BhavishyaDashboardApp.jsx"),gate=source("commercial/OwnerFinanceAccess.jsx");
 assert.match(app,/<OwnerFinanceAccess key=\{verifiedOwnerId\} client=\{supabase\}><GrowthStudio client=\{supabase\}\/><\/OwnerFinanceAccess>/);
 assert.match(app,/<OwnerFinanceAccess key=\{verifiedOwnerId\} client=\{supabase\}><OwnerDraftPrices client=\{supabase\}\/><\/OwnerFinanceAccess>/);
 assert.match(gate,/getAuthenticatorAssuranceLevel\(\)/);
 assert.match(gate,/currentLevel==="aal2"\)\{setStatus\("verified"\)/);
 assert.match(gate,/if\(status==="verified"\)return children/);
 assert.equal((gate.match(/setStatus\("verified"\)/g)||[]).length,1);
 assert.match(gate,/challengeAndVerify\(\{factorId,code\}\)/);
 assert.match(gate,/if\(result.error\)throw Error\(\)/);
 assert.match(gate,/if\(mounted.current\)setRevision\(n=>n\+1\)/);
 assert.doesNotMatch(gate,/localStorage|sessionStorage|console\.log|service_role/);
});
test("fixed and daily price editors explain new quotes and existing order protection",()=>{
 assert.match(source("commercial/OwnerDraftPrices.jsx"),/new catalogue revision for new quotes\. Previously submitted orders and purchased publishing time remain unchanged/);
 assert.match(source("commercial/FlexPublishReview.jsx"),/Owner-controlled rates for new quotes\. Changing a rate does not enable payments/);
});
