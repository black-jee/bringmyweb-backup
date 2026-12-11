import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const read=name=>readFileSync(new URL("../../supabase/proposals/"+name,import.meta.url),"utf8");
const bundle=read("finance-v2-site-scoped-integration-bundle.sql");
const gitBlob=source=>createHash("sha1").update("blob "+Buffer.byteLength(source)+"\0"+source).digest("hex");
test("Release guard is correctly quoted and runs before any schema changes",()=>{
 assert.equal((bundle.match(/\$release_gate\$/g)||[]).length,2);
 assert.doesNotMatch(bundle,/^\s*(?:do \$ |end \$;)/m);
 assert.match(bundle,/do \$release_gate\$ declare release_closed boolean; begin[\s\S]*?end \$release_gate\$;/);
 assert.ok(bundle.indexOf("site_scoped_integration_requires_closed_checkout")<bundle.indexOf("CREATE OR REPLACE FUNCTION"));
 assert.ok(bundle.indexOf("site_scoped_integration_requires_resolved_v2_reservations")<bundle.indexOf("CREATE OR REPLACE FUNCTION"));
 assert.equal((bundle.match(/^begin;$/gm)||[]).length,1);
 assert.equal((bundle.match(/^commit;$/gm)||[]).length,1);
});
test("Every bundled source module is exact and pinned by Git blob SHA",()=>{
 const markers=[...bundle.matchAll(/^-- MODULE: (\S+) \(([a-f0-9]{40})\)$/gm)];
 assert.equal(markers.length,4);
 for(const [,name,sha] of markers){
  const source=read(name);
  assert.equal(gitBlob(source),sha);
  assert.ok(bundle.includes(source.replace(/^\s*begin;\s*$/mi,"").replace(/\ncommit;\s*$/i,"").trim()));
 }
});
test("Separately installed diagnostic source and prerequisite match exactly",()=>{
 const source=read("finance-v2-owner-legacy-order-diagnostic.sql");
 assert.ok(bundle.includes("-- PREREQUISITE: finance-v2-owner-legacy-order-diagnostic.sql ("+gitBlob(source)+")"));
 assert.equal(bundle.split("p.prosrc=$expected$")[1].split("$expected$")[0],source.split("as $$")[1].split("$$;")[0]);
 assert.doesNotMatch(bundle,/create function public\.finance_v2_owner_legacy_order_targets/i);
});
