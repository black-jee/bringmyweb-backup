import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=p=>readFileSync(new URL("../../src/site-studio/"+p,import.meta.url),"utf8");
test("financial owner sections require separate elevated session verification",()=>{
 const app=source("BhavishyaDashboardApp.jsx"),gate=source("commercial/OwnerFinanceAccess.jsx");
 assert.match(app,/<OwnerFinanceAccess key=\{verifiedOwnerId\} client=\{supabase\}><GrowthStudio client=\{supabase\} onManageCurrentPricing=\{FINANCE_V2_PREVIEW\?\(\)=>setDashboardView\("pricing"\):undefined\} onManageCurrentAffiliates=\{FINANCE_V2_PREVIEW&&AFFILIATE_OPERATOR_ENABLED\?\(\)=>setDashboardView\("affiliates"\):undefined\}\/><\/OwnerFinanceAccess>/);
 assert.match(app,/<OwnerFinanceAccess key=\{verifiedOwnerId\} client=\{supabase\}><FinanceAdvancedControls client=\{supabase\} includePlans includeAffiliateTools=\{!FINANCE_V2_PREVIEW\}\/><\/OwnerFinanceAccess>/);
 assert.match(source("finance-v2/FinanceAdvancedControls.jsx"),/includePlans&&tab==="plans"\?<FinancePlanManager client=\{client\}\/>/);
 assert.doesNotMatch(app,/<FinancePlanManager/);
 assert.match(app,/<AffiliateOperatorPanel[^>]*enabled=\{status === "owner" && Boolean\(verifiedOwnerId\)\} financeV2=\{FINANCE_V2_PREVIEW\}/);
 const operator=source("affiliate/AffiliateOperatorPanel.jsx");
 assert.match(operator,/getAuthenticatorAssuranceLevel\(\)/);
 assert.match(operator,/currentLevel!=="aal2"/);
 assert.match(operator,/testAffiliateEnabled&&!state.loading&&!state.error/);
 assert.match(operator,/<AffiliateTestOwner key=\{userId\} supabase=\{supabase\} financeV2=\{financeV2\}/);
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

test("Finance V2 owner manager uses only the new catalogue for plan edits",()=>{
 const s=source("finance-v2/FinancePlanManager.jsx");
 assert.match(s,/client\.rpc\("finance_v2_owner_catalogue"\)/);
 assert.match(s,/client\.rpc\("finance_v2_owner_save_plan"/);
 assert.match(s,/p_expected_revision:form\.revision/);
 assert.match(s,/p_enabled:form\.enabled/);
 assert.doesNotMatch(s,/commercial_owner_revise_price|commercial_test_owner_revise_monthly|commercial_test_owner_revise_flex/);
 assert.match(s,/Payments are not enabled by this action/);
});

test("pricing is prominently available and uninstalled controls remain hidden",()=>{
 const app=source("BhavishyaDashboardApp.jsx");
 assert.match(app,/className="bhavishya-module-grid">\s*<button[^>]*[\s\S]*?setDashboardView\("pricing"\)[\s\S]*?Pricing &amp; publishing plans/);
 assert.match(app,/dashboardView === "pricing" \? "is-active" : ""/);
 assert.doesNotMatch(app,/<FinanceAffiliateRateManager|<FinancePersonalOfferManager/);
 const advanced=source("finance-v2/FinanceAdvancedControls.jsx");
 assert.match(advanced,/client\.rpc\("finance_v2_owner_release_status"\)/);
 assert.match(advanced,/state\?\.personal_offers\?\[\["offers","Personal discounts"\]\]:\[\]/);
 assert.match(advanced,/state\?\.personal_rates\?\[\["rates","Personal commissions"\]\]:\[\]/);
 assert.match(advanced,/tab==="offers"&&state\.personal_offers/);
 assert.match(advanced,/tab==="rates"&&state\.personal_rates/);
 assert.doesNotMatch(advanced,/finance_v2_reserve_order|finance_v2_claim_provider/);
});
