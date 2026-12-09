// Generates a rollback-only Testing001 rehearsal, NEVER an installation script.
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
  },
  {
    "path": "supabase/proposals/commercial-test-owner-monthly-prices.sql",
    "sha": "46911e0964e50a087fe32c0dfa2eb6920d9e91b6"
  },
  {
    "path": "supabase/proposals/commercial-test-short-campaigns.sql",
    "sha": "6d5fbe77b5d56b06ea0e35a545643793b2239845"
  },
  {
    "path": "supabase/proposals/commercial-test-upgrade-review.sql",
    "sha": "ae2d0dc524c65c650ac9644847beac856d537def"
  },
  {
    "path": "supabase/proposals/commercial-test-upgrade-reservation.sql",
    "sha": "32783176b59fd5835a4e414680cf39eff94ac36e"
  },
  {
    "path": "supabase/proposals/commercial-test-upgrade-submission-guard.sql",
    "sha": "94ecd9f3d15bc5c95945955023e15bc4747d3c97"
  },
  {
    "path": "supabase/proposals/commercial-test-upgrade-provider-evidence.sql",
    "sha": "8df1e5ec9922de22657a519c2b9606d7aaa7fdeb"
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
process.stdout.write("begin;\nset local lock_timeout='2s';set local statement_timeout='40s';\ncreate temp table commercial_preflight_snapshots(rel text primary key,cols text[],row_count bigint,fingerprint text);\ncreate function pg_temp.commercial_preflight_fingerprint(p_rel text,p_cols text[]) returns table(row_count bigint,fingerprint text) language plpgsql as $$\nbegin\n return query execute format('select count(*),md5(coalesce(string_agg(h,'''' order by h),'''')) from (select md5((select coalesce(jsonb_object_agg(key,value),''{}''::jsonb) from jsonb_each(to_jsonb(t)) where key=any($1))::text) h from %s t) s',p_rel::regclass) using p_cols;\nend$$;\ndo $$declare rel text;cols text[];r record;begin\n foreach rel in array array['public.site_projects','public.site_drafts','public.site_versions','public.site_publications','public.site_billing_accounts','private.site_test_payment_orders','private.site_test_payment_upgrade_orders','private.site_publishing_payment_evidence','public.payment_evidence','private.site_account_trial_claims','private.bmw_affiliates','private.bmw_affiliate_attributions','private.commercial_test_acquisitions','private.commercial_test_quotes','private.commercial_test_reservations'] loop\n select array_agg(attname::text order by attnum) into cols from pg_attribute where attrelid=rel::regclass and attnum>0 and not attisdropped;\n select * into strict r from pg_temp.commercial_preflight_fingerprint(rel,cols);\n insert into pg_temp.commercial_preflight_snapshots values(rel,cols,r.row_count,r.fingerprint);\n end loop;\nend$$;\n"+parts.join("\n")+"\nset constraints all immediate;\ndo $$begin\n if has_function_privilege('anon','public.commercial_test_template_catalogue(text)','EXECUTE') or not has_function_privilege('authenticated','public.commercial_test_template_catalogue(text)','EXECUTE') then raise exception 'catalogue ACL';end if;\n if has_function_privilege('anon','public.commercial_test_prepare_monthly_quote(uuid)','EXECUTE') or not has_function_privilege('authenticated','public.commercial_test_prepare_monthly_quote(uuid)','EXECUTE') then raise exception 'monthly ACL';end if;\n if has_function_privilege('authenticated','public.commercial_test_record_verified_refund(text,text,text,integer,integer,text,timestamptz)','EXECUTE') or has_function_privilege('anon','public.commercial_test_record_verified_refund(text,text,text,integer,integer,text,timestamptz)','EXECUTE') or not has_function_privilege('service_role','public.commercial_test_record_verified_refund(text,text,text,integer,integer,text,timestamptz)','EXECUTE') then raise exception 'refund ACL';end if;\n if has_function_privilege('authenticated','public.bmw_affiliate_register()','EXECUTE') or has_function_privilege('anon','public.bmw_test_affiliate_apply(text,text,text,text,text,text,boolean,boolean,text)','EXECUTE') or not has_function_privilege('authenticated','public.bmw_test_affiliate_apply(text,text,text,text,text,text,boolean,boolean,text)','EXECUTE') then raise exception 'affiliate ACL';end if;\n if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relkind='r' and (c.relname like 'commercial_test_%' or c.relname='bmw_test_affiliate_applications') and (not c.relrowsecurity or has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE') or has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE'))) then raise exception 'unsafe table access';end if;\n if (select enabled from private.commercial_test_checkout_release) or (select enabled from private.commercial_test_monthly_release) or (select enabled from private.commercial_test_flex_release) or (select enabled from private.commercial_test_access_publish_release) or (select enabled from private.commercial_test_growth_release) or (select enabled from private.commercial_test_exception_checkout_release) or (select enabled from private.commercial_test_exception_rate_release) then raise exception 'release unexpectedly open';end if;\n if exists(select 1 from private.commercial_test_verified_commission_review where payable) then raise exception 'payable review';end if;\nend$$;\n\ndo $$declare s record;r record;begin\n for s in select * from pg_temp.commercial_preflight_snapshots loop\n select * into strict r from pg_temp.commercial_preflight_fingerprint(s.rel,s.cols);\n if (s.row_count,s.fingerprint) is distinct from (r.row_count,r.fingerprint) then raise exception 'existing data changed or concurrent write: %',s.rel;end if;\n end loop;\n if has_function_privilege('anon','public.commercial_test_owner_revise_monthly(text,integer,integer,text)','EXECUTE') or has_function_privilege('service_role','public.commercial_test_owner_revise_monthly(text,integer,integer,text)','EXECUTE') or not has_function_privilege('authenticated','public.commercial_test_owner_revise_monthly(text,integer,integer,text)','EXECUTE') then raise exception 'monthly owner ACL';end if;\nend$$;\nselect '28-proposal preservation rehearsal passed' as result,count(*) as unchanged_tables,sum(row_count) as preserved_rows from pg_temp.commercial_preflight_snapshots;\ndo $$begin if has_function_privilege('anon','public.commercial_test_schedule_short_offer(text,text,integer,text,integer,timestamptz,timestamptz,text)','EXECUTE') or not has_function_privilege('authenticated','public.commercial_test_schedule_short_offer(text,text,integer,text,integer,timestamptz,timestamptz,text)','EXECUTE') then raise exception 'short campaign ACL';end if;end$$;\ndo $$begin if has_function_privilege('anon','public.commercial_test_review_upgrade(uuid,integer)','EXECUTE') or not has_function_privilege('authenticated','public.commercial_test_review_upgrade(uuid,integer)','EXECUTE') then raise exception 'upgrade review ACL';end if;end$$;\ndo $$begin if (select enabled from private.commercial_test_upgrade_reservation_release) or has_function_privilege('anon','public.commercial_test_reserve_upgrade_review(uuid,integer,uuid,uuid,integer,integer)','EXECUTE') or has_function_privilege('service_role','public.commercial_test_reserve_upgrade_review(uuid,integer,uuid,uuid,integer,integer)','EXECUTE') or not has_function_privilege('authenticated','public.commercial_test_reserve_upgrade_review(uuid,integer,uuid,uuid,integer,integer)','EXECUTE') then raise exception 'upgrade reservation gate or ACL';end if;end$$;\ndo $$declare rel text; role_name text;begin\n foreach rel in array array['private.commercial_test_upgrade_submission_intents','private.commercial_test_upgrade_provider_orders','private.commercial_test_upgrade_captures'] loop\n  foreach role_name in array array['anon','authenticated','service_role'] loop\n   if has_table_privilege(role_name,rel,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') then raise exception 'upgrade evidence ACL: % %',rel,role_name;end if;\n  end loop;\n end loop;\n if exists(select 1 from private.commercial_test_upgrade_submission_intents) or exists(select 1 from private.commercial_test_upgrade_provider_orders) or exists(select 1 from private.commercial_test_upgrade_captures) then raise exception 'unexpected upgrade evidence';end if;\nend$$;\nrollback;\n");
