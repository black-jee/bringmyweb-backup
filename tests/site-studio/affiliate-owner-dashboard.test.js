import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
test("affiliate operator lives only in the private owner dashboard",()=>{
 const customer=read("src/site-studio/SiteStudioApp.jsx"),owner=read("src/site-studio/BhavishyaDashboardApp.jsx"),panel=read("src/site-studio/affiliate/AffiliateOperatorPanel.jsx");
 assert.doesNotMatch(customer,/AffiliateOperatorPanel|affiliate-operator/);
 assert.match(owner,/dashboardView === "affiliates" && AFFILIATE_OPERATOR_ENABLED/);
 assert.match(owner,/setVerifiedOwnerId\(user.id\)/);
 assert.match(owner,/enabled=\{status === "owner" && Boolean\(verifiedOwnerId\)\}/);
 assert.match(owner,/VITE_SITE_AFFILIATE_OPERATOR_ENABLED === "true"/);
 assert.match(panel,/currentLevel!=="aal2"/);
});
