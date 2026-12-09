import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const checks=[
  ["no listener until real restoration settles","SiteStudioApp.jsx",/const initialSession = Promise\.resolve\(\)\.then\(\(\) => supabase\.auth\.getSession\(\)\);[\s\S]+const finishInitial[\s\S]+subscribeToAuthChanges\(\);/],
  ["timeout is distinct from signed-out","SiteStudioApp.jsx",/setAuthStatus\("restore-timeout"\);[\s\S]+initialSession\.then\(finishInitial/],
  ["stale account work fenced","SiteStudioApp.jsx",/eventVersion === authResolutionRef\.current/],
  ["workspace keyed by account","SiteStudioApp.jsx",/<LazySiteStudioWorkspace key=\{user\.id\}/],
  ["current session logout only","SiteStudioApp.jsx",/supabase\.auth\.signOut\(\{scope:"local"\}\)/],
  ["logout clears return target","SiteStudioApp.jsx",/sessionStorage\.removeItem\(AUTH_RETURN_TO_KEY\)/],
  ["Google explicit account picker","auth/SiteStudioAuthExperience.jsx",/queryParams: \{ prompt: "select_account" \}/],
  ["Google double-submit guard","auth/SiteStudioAuthExperience.jsx",/if \(busy \|\| googleSubmitLock\.current \|\| emailSubmitLock\.current\) return/],
  ["new Preview cards scoped to Testing001","SiteStudioWorkspace.jsx",/const COMMERCIAL_PRICING_PREVIEW = SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "preview" && SUPABASE_URL === "https:\/\/vctyqqzedytovfsayqae\.supabase\.co"/],
  ["old price cards suppressed in commercial preview","SiteStudioWorkspace.jsx",/!COMMERCIAL_PRICING_PREVIEW && !COMMERCIAL_CHECKOUT_UI && <div className="bmw-billing-plans" aria-label="Paid publishing plans"/],
  ["same-order recovery remains","SiteStudioWorkspace.jsx",/void reconcileTestPaymentTransaction\(blockedPlanOrder\.transaction_id\)/],
  ["two verified price reviews","commercial/CommercialPriceShowcase.jsx",/Promise\.all\(\[90,365\]\.map[\s\S]+commercial_test_review_my_price/],
  ["review never enables checkout","commercial/CommercialPriceShowcase.jsx",/<button className="studio-secondary" type="button" disabled>Checkout not released/],
  ["Flex is illustrative","commercial/CommercialPriceShowcase.jsx",/This calculator is illustrative until Flex is released/],
  ["landing has brand content","commercial/BusinessHome.jsx",/id="why-us"[\s\S]+id="about"/]
];
for(const [name,path,pattern] of checks)test(name,()=>assert.match(readFileSync(new URL("../../src/site-studio/"+path,import.meta.url),"utf8"),pattern));

test("public landing has no template or price catalogue",()=>assert.doesNotMatch(readFileSync(new URL("../../src/site-studio/commercial/BusinessHome.jsx",import.meta.url),"utf8"),/CommercialPriceGuide|TemplateStartReview|BioStudio|SkillBridge|id="pricing"|₹/));
