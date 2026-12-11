import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
test("customer refund paths reuse billing, support and account notifications",()=>{
 const ws=readFileSync(new URL("../../src/site-studio/SiteStudioWorkspace.jsx",import.meta.url),"utf8");
 const menu=readFileSync(new URL("../../src/site-studio/refresh/StudioWorkspaceAccountMenu.jsx",import.meta.url),"utf8");
 assert.match(ws,/useCustomerRefundUpdates\(supabase,user.id,workspaceUpdatesOpen\)/);
 assert.match(ws,/setSupportInitialKind\("refund"\);setScreen\("help"\)/);
 assert.match(menu,/Refund activity · Test Mode/);assert.match(menu,/refundNotificationCopy\(row\)/);
});
