// Rollback-only full Testing001 rehearsal. Not an installer.
// Preserve the original 33-module generator and all of its existing assertions.
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const baseline=spawnSync(process.execPath,[fileURLToPath(new URL("./generate-commercial-test-activation-rehearsal.mjs",import.meta.url))],{encoding:"utf8",maxBuffer:8*1024*1024});
if(baseline.status!==0||baseline.error)throw Error("Cannot generate pinned 33-module baseline");
const modules=[
  {
    "path": "supabase/proposals/commercial-test-payout-simulation.sql",
    "sha": "07f50d5fa26ec0d5bf20924cdd7780e9871f96f5",
    "wrapped": false
  },
  {
    "path": "supabase/proposals/commercial-test-upgrade-review-bridge.sql",
    "sha": "6467ce0f4e1de0270a972c0395f664a431a21b23",
    "wrapped": false
  },
  {
    "path": "supabase/proposals/commercial-test-upgrade-archive-binding.sql",
    "sha": "e9f18cc31f3821f182aad4da9bdf01b9881a7934",
    "wrapped": false
  },
  {
    "path": "supabase/proposals/commercial-test-upgrade-verified-refunds.sql",
    "sha": "105838f9be86c90787c31b8fc03bd93403e625a2",
    "wrapped": false
  },
  {
    "path": "supabase/proposals/commercial-test-refund-lock-order.sql",
    "sha": "6da0159e4584fd7acdd0bad24762f89807a23402",
    "wrapped": true
  },
  {
    "path": "supabase/proposals/commercial-test-dispute-evidence.sql",
    "sha": "0960fc2d954a383ed56a415105e2c294b4111836",
    "wrapped": true
  },
  {
    "path": "supabase/proposals/commercial-test-upgrade-financial-holds.sql",
    "sha": "4e0f63f9f000ecc06f600b4b9da467885dfaf81f",
    "wrapped": true
  },
  {
    "path": "supabase/proposals/commercial-test-affiliate-financial-holds.sql",
    "sha": "72da100b861edff004d81651d80b5f83b1ade48c",
    "wrapped": true
  },
  {
    "path": "supabase/proposals/commercial-test-entitlement-reconciliation.sql",
    "sha": "06b355f6d362195cfe2cc6b2404e31b3109a522f",
    "wrapped": true
  },
  {
    "path": "supabase/proposals/commercial-test-entitlement-coverage-assessment.sql",
    "sha": "450e49bf875353075bddcc1692d228650c1ff409",
    "wrapped": true
  },
  {
    "path": "supabase/proposals/commercial-test-refund-entitlement-owner-read.sql",
    "sha": "f081db7cfbdabfa68938adef4a2e3e9168c555e0",
    "wrapped": true
  },
  {
    "path": "supabase/proposals/commercial-test-refund-entitlement-publication.sql",
    "sha": "e5ea2f5d8498731f204dbc9c46b962038011f3a4",
    "wrapped": true
  },
  {
    "path": "supabase/proposals/commercial-test-refund-entitlement-renewal-chain.sql",
    "sha": "46425e158ae0fc9c83f5f1c230dd937ea2fdece5",
    "wrapped": true
  },
  {
    "path": "supabase/proposals/commercial-test-dispute-ingestion.sql",
    "sha": "79340ac5c7619d9933ec9e79b84e2c6516054a41",
    "wrapped": true
  }
];
const parts=modules.map(({path,sha,wrapped})=>{
 const bytes=readFileSync(new URL("../"+path,import.meta.url));
 if(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex")!==sha)throw Error("Source changed: "+path);
 let sql=bytes.toString("utf8");
 const boundaries=[...sql.matchAll(/^\s*(begin|commit|rollback)\s*;[ \t]*$/gim)].map(x=>x[1].toLowerCase());
 if(JSON.stringify(boundaries)!==JSON.stringify(wrapped?["begin","commit"]:[]))throw Error("Unexpected transaction boundary: "+path);
 if(wrapped){
  if(!/^(?:\s*--[^\n]*\n|\s*\n)*begin;[ \t]*\n/i.test(sql)||! /\ncommit;\s*$/i.test(sql))throw Error("Not an outer transaction: "+path);
  sql=sql.replace(/^begin;[ \t]*$/im,"").replace(/\ncommit;\s*$/i,"\n");
 }
 return "-- SOURCE: "+path+" blob "+sha+"\n"+sql.trimEnd()+"\n";
});
const marker="\nset constraints all immediate;\ndo $$begin\n if has_function_privilege('anon','public.commercial_test_template_catalogue(text)'";
if(baseline.stdout.split(marker).length!==2||!baseline.stdout.endsWith("rollback;\n"))throw Error("Baseline rehearsal boundary changed");
const cut=baseline.stdout.indexOf(marker);
const assertions=`
do $$declare rel record; role_name text; fn text; enabled boolean;
begin
 for rel in select c.oid,n.nspname,c.relname,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relkind='r' and c.relname like 'commercial_test_%' loop
  if not rel.relrowsecurity then raise exception 'missing RLS %',rel.relname;end if;
  if rel.relname like '%_release' then
   execute format('select coalesce(bool_or(enabled),false) from %I.%I',rel.nspname,rel.relname) into enabled;
   if enabled then raise exception 'release unexpectedly open %',rel.relname;end if;
  end if;
 end loop;
 foreach fn in array array['private.commercial_test_record_dispute_event(text,text,text,text,text,integer,integer,integer,text,text,text,timestamptz,text)','private.commercial_test_full_refund_read_hold(uuid,uuid,timestamptz)','private.commercial_test_assess_paid_coverage(uuid,uuid,timestamptz)','private.commercial_test_entitlement_reconciliation_snapshot(uuid,uuid)'] loop
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,fn,'EXECUTE') then raise exception 'private function ACL % %',role_name,fn;end if;
  end loop;
 end loop;
 fn:='public.commercial_test_ingest_verified_dispute(text,text,text,text,text,integer,integer,integer,text,text,text,timestamptz,text)';
 if has_function_privilege('anon',fn,'EXECUTE') or has_function_privilege('authenticated',fn,'EXECUTE') or not has_function_privilege('service_role',fn,'EXECUTE') then raise exception 'dispute bridge ACL';end if;
 foreach role_name in array array['anon','authenticated','service_role'] loop
  if has_table_privilege(role_name,'private.commercial_test_dispute_events','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_table_privilege(role_name,'private.commercial_test_entitlement_review_records','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') then raise exception 'private financial ledger ACL %',role_name;end if;
 end loop;
 if exists(select 1 from private.commercial_test_dispute_events) or exists(select 1 from private.commercial_test_upgrade_verified_refunds) or exists(select 1 from private.commercial_test_entitlement_review_records) then raise exception 'unexpected new evidence';end if;
end $$;
select '47-proposal candidate preservation rehearsal passed' result,count(*) unchanged_tables,sum(row_count) preserved_rows from pg_temp.commercial_preflight_snapshots;
`;
const query=(baseline.stdout.slice(0,cut)+"\n"+parts.join("\n")+baseline.stdout.slice(cut)).replace("33-proposal candidate preservation rehearsal passed","base activation checks passed").replace(/rollback;\n$/,()=>assertions+"rollback;\n");
if(!query.startsWith("begin;\nset local lock_timeout='2s';set local statement_timeout='40s';")||!query.endsWith("rollback;\n")||/^\s*commit\s*;/im.test(query)||[...query.matchAll(/^\s*rollback\s*;/gim)].length!==1||[...query.matchAll(/^\s*begin\s*;/gim)].length!==1)throw Error("Unsafe rehearsal scope");
process.stdout.write(query);
