// Catalog-derived rollback-only integration: actual upgrade activation and renewal,
// followed by verified refund evidence and immutable reconciliation review.
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {readFileSync} from "node:fs";
const base=spawnSync(process.execPath,[fileURLToPath(new URL("./commercial-test-upgrade-recovery-renewal-fixture.mjs",import.meta.url))],{encoding:"utf8",maxBuffer:8*1024*1024});
if(base.status!==0||base.error)throw Error("Cannot generate renewal fixture");
const cut=base.stdout.lastIndexOf("rollback;");
if(cut<0||base.stdout.slice(cut).trim()!=="rollback;")throw Error("Unexpected rollback boundary");
// Keep all the existing temporary-schema assertions and transaction rollback.
// Actual role/ACL and independent-session checks are in the separate Python suite.
const remap=s=>s.replace(/^\s*(?:begin|commit);\s*$/gim,"")
 .replace(/create table private\.commercial_test_/g,"create temp table private.commercial_test_")
 .replace(/\b(?:private|public|auth)\.(?=[a-z_])/g,"pg_temp.")
 .replace(/revoke all on (?:function )?pg_temp\.[^;]+;/g,"")
 .replace(/grant execute on function pg_temp\.[^;]+;/g,"");
const modules=["commercial-test-upgrade-verified-refunds","commercial-test-refund-lock-order","commercial-test-dispute-evidence","commercial-test-entitlement-reconciliation","commercial-test-entitlement-coverage-assessment"];
process.stdout.write(base.stdout.slice(0,cut)+modules.map(n=>remap(readFileSync(new URL("../../supabase/proposals/"+n+".sql",import.meta.url),"utf8"))).join("\n")+`
do $fixture$
declare r pg_temp.commercial_test_upgrade_reservations%rowtype;
 u pg_temp.commercial_test_upgrade_settlements%rowtype;
 n pg_temp.commercial_test_settlements%rowtype;
 o pg_temp.site_test_payment_orders%rowtype;
 before_b jsonb; before_pub jsonb; facts jsonb; result jsonb;
 stamp timestamptz:=clock_timestamp();
begin
 select x.* into strict r from pg_temp.commercial_test_upgrade_reservations x join pg_temp.commercial_test_upgrade_activations a on a.reservation_id=x.id;
 select * into strict u from pg_temp.commercial_test_upgrade_settlements where reservation_id=r.id;
 select * into strict n from pg_temp.commercial_test_settlements where prior_provider_order_id=u.provider_order_id;
 select * into strict o from pg_temp.site_test_payment_orders where id=r.source_order_id;
 select to_jsonb(b) into strict before_b from pg_temp.site_billing_accounts b where project_id=r.project_id;
 select to_jsonb(p) into strict before_pub from pg_temp.site_publications p where project_id=r.project_id;
 if not exists(select 1 from pg_temp.commercial_test_entitlement_reconciliation_segments where purchase_id=n.order_id and review_status='independent_paid_segment' and starts_at=u.expires_at and expires_at=n.expires_at) then raise exception 'actual renewal interval missing';end if;
 if not exists(select 1 from pg_temp.commercial_test_entitlement_reconciliation_segments where purchase_id=r.source_order_id and replaced_by_upgrade=r.id) then raise exception 'actual consumed source missing';end if;
 perform pg_temp.commercial_test_record_upgrade_verified_refund('rfnd_fixture_entitlement_upgrade',u.provider_payment_id,u.provider_order_id,u.captured_minor,u.captured_minor,'INR',stamp);
 if not exists(select 1 from pg_temp.commercial_test_entitlement_reconciliation_segments where purchase_id=r.id and review_status='upgrade_capture_fully_refunded_review' and refunded_minor=u.captured_minor) then raise exception 'actual upgrade refund not classified';end if;
 perform pg_temp.commercial_test_record_verified_refund('rfnd_fixture_entitlement_source',o.provider_payment_id,o.provider_order_id,o.amount_minor,o.amount_minor,'INR',stamp);
 if not exists(select 1 from pg_temp.commercial_test_entitlement_reconciliation_segments where purchase_id=r.id and review_status='consumed_source_refund_review' and source_refunded_minor=o.amount_minor) then raise exception 'actual source refund not propagated';end if;
 if not exists(select 1 from pg_temp.commercial_test_entitlement_reconciliation_segments where purchase_id=n.order_id and review_status='independent_paid_segment' and refunded_minor=0 and starts_at=u.expires_at and expires_at=n.expires_at) then raise exception 'independent renewal changed';end if;
 -- Check actual paid intervals at both edges: no early renewal or extra day.
 result:=pg_temp.commercial_test_assess_paid_coverage(r.account_id,r.project_id,u.starts_at);
 if result->>'paid_coverage_status' is distinct from 'financial_review_required' then raise exception 'refunded upgrade incorrectly assessed %',result;end if;
 result:=pg_temp.commercial_test_assess_paid_coverage(r.account_id,r.project_id,u.expires_at-interval '1 microsecond');
 if result->>'paid_coverage_status' is distinct from 'financial_review_required' or (result->>'next_independent_segment_start')::timestamptz is distinct from n.starts_at then raise exception 'future renewal applied early %',result;end if;
 result:=pg_temp.commercial_test_assess_paid_coverage(r.account_id,r.project_id,n.starts_at);
 if result->>'paid_coverage_status' is distinct from 'independent_segment_present' or result->>'authorization_changed' is distinct from 'false' then raise exception 'renewal start not preserved %',result;end if;
 result:=pg_temp.commercial_test_assess_paid_coverage(r.account_id,r.project_id,n.expires_at-interval '1 microsecond');
 if result->>'paid_coverage_status' is distinct from 'independent_segment_present' then raise exception 'paid renewal ends early %',result;end if;
 result:=pg_temp.commercial_test_assess_paid_coverage(r.account_id,r.project_id,n.expires_at);
 if result->>'paid_coverage_status' is distinct from 'no_current_paid_segment_observed' then raise exception 'expired renewal incorrectly counted %',result;end if;
 facts:=pg_temp.commercial_test_entitlement_reconciliation_snapshot(r.account_id,r.project_id);
 result:=pg_temp.commercial_test_record_entitlement_review(gen_random_uuid(),r.account_id,r.project_id,'escalate_financial_review','Synthetic integrated reconciliation',facts);
 if result->>'authorization_changed' is distinct from 'false' or result->>'snapshot_current' is distinct from 'true' then raise exception 'integrated review result invalid';end if;
 if (select to_jsonb(b) from pg_temp.site_billing_accounts b where project_id=r.project_id) is distinct from before_b
 or (select to_jsonb(p) from pg_temp.site_publications p where project_id=r.project_id) is distinct from before_pub then raise exception 'review mutated actual billing or publication';end if;
end $fixture$;
select 'PASS: catalog-derived upgrade refund, source refund, independent renewal and immutable review integration' result;
rollback;
`);
