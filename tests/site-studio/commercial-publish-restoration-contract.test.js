import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const workspace=readFileSync(new URL("../../src/site-studio/SiteStudioWorkspace.jsx",import.meta.url),"utf8");
const prices=readFileSync(new URL("../../src/site-studio/commercial/CommercialPriceShowcase.jsx",import.meta.url),"utf8");
test("publish and payment history URLs retain their selected project and restore only an owned draft",()=>{
 assert.match(workspace,/const restorablePages = \["site-preview", "privacy-settings", "publish-plans", "test-payments"/);
 assert.match(workspace,/if \(\["site-preview", "privacy-settings", "publish-plans", "test-payments"[\s\S]{0,180}\.includes\(screen\) && projectId\) url.searchParams.set\("project", projectId\)/);
 assert.match(workspace,/\.eq\("id", projectId\)\.eq\("owner_user_id", user.id\)\.maybeSingle\(\)/);
 assert.match(workspace,/if \(\["publish-plans","test-payments"\]\.includes\(requested\) && !params.get\("project"\)\) return "sites"/);
 assert.match(workspace,/if\(binding\?\.owner!==user\.id\|\|binding\?\.projectId!==historyProject\|\|!binding\?\.lease\?\.isCurrent\(\)\)\{\s*window\.location\.reload\(\)/);
});
test("commercial review explains one publishing website and no-charge republishing",()=>{
 assert.ok(workspace.includes('One account is bound to one publishing website and its selected template.'));
 assert.ok(workspace.includes('Publish changes — ₹0'));
 assert.ok(prices.includes('["personal","personal_offer","exceptional"].includes(q.price_reason)'));
});
