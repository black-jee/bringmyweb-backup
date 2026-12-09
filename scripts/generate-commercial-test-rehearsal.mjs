// Generates a rollback-only SQL rehearsal, NEVER an installation script.
// Run on Testing001 only, as one transaction. Source blobs pinned to reviewed commit.
// No connector keys or environment changes are needed to generate the SQL.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const modules=[
  {
    "path": "supabase/proposals/commercial-test-order-terms.sql",
    "sha": "87c79097d3ff6bea7299f2fa768d9a33e23cafee"
  },
  {
    "path": "supabase/proposals/commercial-test-fulfillment.sql",
    "sha": "05932bb1cf29ac6c466abf195f99edadf375f3cd"
  },
  {
    "path": "supabase/proposals/commercial-test-offer-lifecycle.sql",
    "sha": "c3b94c184c4e4ad7ece9a5365fcf602c296d501f"
  },
  {
    "path": "supabase/proposals/commercial-test-cross-intent.sql",
    "sha": "b2d39b22d5e736d7a9f7caba1935cc80ba975f2a"
  },
  {
    "path": "supabase/proposals/commercial-test-billing-history.sql",
    "sha": "0a3d285766f688dc1a679b4d6d60884256126444"
  },
  {
    "path": "supabase/proposals/commercial-test-affiliate-candidates.sql",
    "sha": "9a1d1e1cc5efa3d939e7fbc9af398affde8fc8ab"
  },
  {
    "path": "supabase/proposals/commercial-test-checkout-bridge.sql",
    "sha": "747f9488353e6c981a39d6cbeebaab6b4a7e9318"
  },
  {
    "path": "supabase/proposals/commercial-test-exception-policy.sql",
    "sha": "96721e2db68e339178f8c4a7afc92d37b9e759cc"
  },
  {
    "path": "supabase/proposals/commercial-test-access-passes.sql",
    "sha": "51d1dddb6a70cba99b8531fa588315d8da1134a4"
  },
  {
    "path": "supabase/proposals/commercial-test-flex-pricing.sql",
    "sha": "c9e46bd165cccb37ec0a0a1f2e6273373e02674f"
  },
  {
    "path": "supabase/proposals/commercial-test-flex-integration.sql",
    "sha": "5ca7c3f6546eecf33ba3d302c430d4bca340a627"
  },
  {
    "path": "supabase/proposals/commercial-test-exception-checkout.sql",
    "sha": "f7b27dc97ec54c8f4400320fb003b5a145813763"
  },
  {
    "path": "supabase/proposals/commercial-test-exception-commission.sql",
    "sha": "fed8f9f1427629661c4cc40c62c99f6e5d156f58"
  },
  {
    "path": "supabase/proposals/commercial-test-unified-catalogue.sql",
    "sha": "1d62a1dd4e7da3cc8fb5aa073e650d188cf6b45c"
  },
  {
    "path": "supabase/proposals/commercial-test-monthly-checkout.sql",
    "sha": "7aa0195298b6e394505b7438a7ccd90e76b05147"
  },
  {
    "path": "supabase/proposals/commercial-test-scheduled-template-offers.sql",
    "sha": "816e4318a980eaff896f886c161bfc5f3f01d57c"
  },
  {
    "path": "supabase/proposals/commercial-test-access-publishing.sql",
    "sha": "87d2c03c108842a15ef61582caa4999429e26f49"
  },
  {
    "path": "supabase/proposals/commercial-test-growth-owner.sql",
    "sha": "195470e7d1bd9b300fafe53fff30094bff505848"
  },
  {
    "path": "supabase/proposals/commercial-test-customer-plan-availability.sql",
    "sha": "4ff9b1135e42c8eb624a47ae3fe1446b86c998a2"
  },
  {
    "path": "supabase/proposals/commercial-test-affiliate-application.sql",
    "sha": "0262872cd8ed3b7a6bfcc6f2c75f13d82fec1539"
  },
  {
    "path": "supabase/proposals/commercial-test-verified-refunds.sql",
    "sha": "938ea89107ae21be8bd4325057579418f6d6d05f"
  },
  {
    "path": "supabase/proposals/commercial-test-verified-commission-review.sql",
    "sha": "b4588c82d086eeff9178a678a35aa8ab57deaa04"
  }
];
const parts=modules.map(({path,sha})=>{
 const bytes=readFileSync(new URL("../"+path,import.meta.url));
 const hash=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
 if(hash!==sha)throw Error("Source changed: "+path+"; re-review before updating the pin.");
 const sql=bytes.toString("utf8");
 if(/^\s*(commit|rollback)\s*;/im.test(sql))throw Error("Unexpected transaction boundary: "+path);
 return "-- SOURCE: "+path+" blob "+sha+"\n"+sql.trimEnd()+"\n";
});
process.stdout.write("begin;\nset local lock_timeout='2s';set local statement_timeout='40s';\n"+parts.join("\n")+"\nset constraints all immediate;\n"+"do $$begin\n if has_function_privilege('anon','public.commercial_test_template_catalogue(text)','EXECUTE') or not has_function_privilege('authenticated','public.commercial_test_template_catalogue(text)','EXECUTE') then raise exception 'catalogue ACL';end if;\n if has_function_privilege('anon','public.commercial_test_prepare_monthly_quote(uuid)','EXECUTE') or not has_function_privilege('authenticated','public.commercial_test_prepare_monthly_quote(uuid)','EXECUTE') then raise exception 'monthly ACL';end if;\n if has_function_privilege('authenticated','public.commercial_test_record_verified_refund(text,text,text,integer,integer,text,timestamptz)','EXECUTE') or has_function_privilege('anon','public.commercial_test_record_verified_refund(text,text,text,integer,integer,text,timestamptz)','EXECUTE') or not has_function_privilege('service_role','public.commercial_test_record_verified_refund(text,text,text,integer,integer,text,timestamptz)','EXECUTE') then raise exception 'refund ACL';end if;\n if has_function_privilege('authenticated','public.bmw_affiliate_register()','EXECUTE') or has_function_privilege('anon','public.bmw_test_affiliate_apply(text,text,text,text,text,text,boolean,boolean,text)','EXECUTE') or not has_function_privilege('authenticated','public.bmw_test_affiliate_apply(text,text,text,text,text,text,boolean,boolean,text)','EXECUTE') then raise exception 'affiliate ACL';end if;\n if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relkind='r' and (c.relname like 'commercial_test_%' or c.relname='bmw_test_affiliate_applications') and (not c.relrowsecurity or has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE') or has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE'))) then raise exception 'unsafe table access';end if;\n if (select enabled from private.commercial_test_checkout_release) or (select enabled from private.commercial_test_monthly_release) or (select enabled from private.commercial_test_flex_release) or (select enabled from private.commercial_test_access_publish_release) or (select enabled from private.commercial_test_growth_release) or (select enabled from private.commercial_test_exception_checkout_release) or (select enabled from private.commercial_test_exception_rate_release) then raise exception 'release unexpectedly open';end if;\n if exists(select 1 from private.commercial_test_verified_commission_review where payable) then raise exception 'payable review';end if;\nend$$;\nselect '22-proposal rehearsal passed' as result;"+"\nrollback;\n");
