// Rollback-only candidate rehearsal. Never an installation script.
// Keep the original reviewed 28-module generator separate; activation remains disabled.
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const baseline=spawnSync(process.execPath,[fileURLToPath(new URL("./generate-commercial-test-rehearsal.mjs",import.meta.url))],{encoding:"utf8",maxBuffer:4*1024*1024});
if(baseline.status!==0||baseline.error)throw Error("Cannot generate reviewed baseline");
const modules=[
  {
    "path": "supabase/proposals/commercial-test-upgrade-capture-preflight.sql",
    "sha": "c0bee51bfcc510976899677f2aea1d28dbe3ff35"
  },
  {
    "path": "supabase/proposals/commercial-test-upgrade-credit-ledger.sql",
    "sha": "814ebe6e3c8f52831074fd1d23a752c775b7e5a0"
  },
  {
    "path": "supabase/proposals/commercial-test-upgrade-activation.sql",
    "sha": "ebc67c861d4af9512d63761570ccfd616b78fdca"
  },
  {
    "path": "supabase/proposals/commercial-test-upgrade-history.sql",
    "sha": "35fb48e92c0cd0078eb1f9e6e13a13b770e9818a"
  },
  {
    "path": "supabase/proposals/commercial-test-upgrade-recovery-renewal.sql",
    "sha": "9bba80f28723913ef163a0d0034071c559a72ada"
  }
];
const parts=modules.map(({path,sha})=>{
 const bytes=readFileSync(new URL("../"+path,import.meta.url));
 if(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex")!==sha)throw Error("Candidate source changed: "+path);
 const sql=bytes.toString("utf8");
 if(/^\s*(commit|rollback)\s*;/im.test(sql))throw Error("Unexpected transaction boundary: "+path);
 return "-- SOURCE: "+path+" blob "+sha+"\n"+sql.trimEnd()+"\n";
});
const marker="\nset constraints all immediate;\ndo $$begin\n if has_function_privilege('anon','public.commercial_test_template_catalogue(text)'";
if(baseline.stdout.split(marker).length!==2||!baseline.stdout.endsWith("rollback;\n"))throw Error("Baseline rehearsal boundary changed");
const cut=baseline.stdout.indexOf(marker);
const query=(baseline.stdout.slice(0,cut)+"\n"+parts.join("\n")+baseline.stdout.slice(cut)).replace("28-proposal preservation rehearsal passed","base preservation fingerprint checks passed").replace(/rollback;\n$/,()=>"do $$declare rel text;role_name text;fn text;begin\n if (select enabled from private.commercial_test_upgrade_activation_release) then raise exception 'activation gate open';end if;\n foreach rel in array array['private.commercial_test_upgrade_settlements','private.commercial_test_upgrade_credit_consumptions','private.commercial_test_upgrade_activations','private.commercial_test_upgrade_clearances','private.commercial_test_upgrade_activation_release'] loop\n  if not exists(select 1 from pg_class c where c.oid=rel::regclass and c.relrowsecurity) then raise exception 'missing RLS %',rel;end if;\n  foreach role_name in array array['anon','authenticated','service_role'] loop\n   if has_table_privilege(role_name,rel,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') then raise exception 'unsafe upgrade table % %',rel,role_name;end if;\n  end loop;\n end loop;\n foreach fn in array array['private.commercial_test_validate_upgrade_capture(uuid)','private.commercial_test_stage_upgrade_ledger(uuid)','private.commercial_test_activate_upgrade(uuid,uuid)','private.commercial_test_require_upgrade_clearance(uuid,uuid)'] loop\n  foreach role_name in array array['anon','authenticated','service_role'] loop\n   if has_function_privilege(role_name,fn,'EXECUTE') then raise exception 'unsafe upgrade function % %',fn,role_name;end if;\n  end loop;\n end loop;\n if exists(select 1 from private.commercial_test_upgrade_settlements) or exists(select 1 from private.commercial_test_upgrade_credit_consumptions) or exists(select 1 from private.commercial_test_upgrade_activations) or exists(select 1 from private.commercial_test_upgrade_clearances) then raise exception 'unexpected activation evidence';end if;\nend $$;\ndo $$begin\n if has_function_privilege('anon','public.get_my_commercial_test_billing_history(uuid,integer,timestamptz,uuid,text)','EXECUTE') or has_function_privilege('service_role','public.get_my_commercial_test_billing_history(uuid,integer,timestamptz,uuid,text)','EXECUTE') or not has_function_privilege('authenticated','public.get_my_commercial_test_billing_history(uuid,integer,timestamptz,uuid,text)','EXECUTE') then raise exception 'history ACL';end if;\n if has_function_privilege('anon','public.commercial_test_my_upgrade_review_reservation()','EXECUTE') or has_function_privilege('service_role','public.commercial_test_my_upgrade_review_reservation()','EXECUTE') or not has_function_privilege('authenticated','public.commercial_test_my_upgrade_review_reservation()','EXECUTE') then raise exception 'recovery ACL';end if;\n if has_function_privilege('authenticated','public.complete_site_test_payment_order(text,text,integer,text)','EXECUTE') or has_function_privilege('anon','public.complete_site_test_payment_order(text,text,integer,text)','EXECUTE') or not has_function_privilege('service_role','public.complete_site_test_payment_order(text,text,integer,text)','EXECUTE') then raise exception 'renewal fulfillment ACL';end if;\nend $$;\nselect '33-proposal candidate preservation rehearsal passed' result,count(*) unchanged_tables,sum(row_count) preserved_rows from pg_temp.commercial_preflight_snapshots;\n"+"rollback;\n");
if(!query.startsWith("begin;\nset local lock_timeout='2s';set local statement_timeout='40s';")||!query.endsWith("rollback;\n")||/^\s*commit\s*;/im.test(query)||[...query.matchAll(/^\s*rollback\s*;/gim)].length!==1)throw Error("Unsafe candidate rehearsal scope");
process.stdout.write(query);
