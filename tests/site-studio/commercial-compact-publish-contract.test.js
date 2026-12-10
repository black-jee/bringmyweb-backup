import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../src/site-studio/"+p,import.meta.url),"utf8");
test("compact publishing flow prioritizes existing orders and selected plan without repeating catalogue",()=>{
 const cards=read("commercial/CommercialPriceShowcase.jsx"),checkout=read("commercial/CommercialCheckout.jsx"),workspace=read("SiteStudioWorkspace.jsx");
 assert.match(cards,/if\(checkoutOccupied\|\|selection\|\|paidAccess\)return null/);
 assert.match(cards,/<details className="bmw-compact-flex">/);
 assert.match(cards,/if\(publish\)return <article className=\{"bmw-compact-plan"/);
 assert.match(checkout,/onCheckoutState\?\.\(next\)/);
 assert.match(checkout,/sharedPlanSelection&&term===null&&!r&&state&&!loadError&&!message&&!pendingSelection/);
 assert.match(workspace,/checkoutOccupied=\{Boolean\(upgradePendingOrder\|\|blockedPlanOrder\|\|commercialCheckoutSnapshot/);
 assert.match(workspace,/commercialCheckoutSnapshot\.state\?\.enabled!==true/);
 assert.match(checkout,/await submitCheckout\(client,r\)/);
 assert.match(checkout,/await verifyCheckout\(client,order,payment\)/);
});
