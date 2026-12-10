// Synthetic refund evidence after archived activation; no real provider or customer writes.
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {readFileSync} from "node:fs";
const base=spawnSync(process.execPath,[fileURLToPath(new URL("./commercial-test-upgrade-archive-binding-fixture.mjs",import.meta.url))],{encoding:"utf8",maxBuffer:4*1024*1024});
if(base.status!==0||base.error)throw Error("Cannot generate archive fixture");
const cut=base.stdout.lastIndexOf("rollback;");
if(cut<0||base.stdout.slice(cut).trim()!=="rollback;")throw Error("Unexpected rollback boundary");
const remap=s=>s.replace(/create table private\.commercial_test_/g,"create temp table private.commercial_test_").replace(/\b(?:private|public|auth)\.(?=[a-z_])/g,"pg_temp.").replace(/revoke all on (?:function )?pg_temp\.[^;]+;/g,"");
const sql=readFileSync(new URL("../../supabase/proposals/commercial-test-upgrade-verified-refunds.sql",import.meta.url),"utf8");
process.stdout.write(base.stdout.slice(0,cut)+remap(sql)+`
do $fixture$ declare c pg_temp.commercial_test_upgrade_captures%rowtype; p pg_temp.commercial_test_upgrade_provider_orders%rowtype; r pg_temp.commercial_test_upgrade_reservations%rowtype; stamp timestamptz:=clock_timestamp(); before_b jsonb; result jsonb; refund_key text:='rfnd_upgrade_'||replace(gen_random_uuid()::text,'-',''); existing_key text;begin
 select cp.* into strict c from pg_temp.commercial_test_upgrade_captures cp join pg_temp.commercial_test_upgrade_activations a on a.reservation_id=cp.reservation_id;
 select * into strict p from pg_temp.commercial_test_upgrade_provider_orders where reservation_id=c.reservation_id;
 select * into strict r from pg_temp.commercial_test_upgrade_reservations where id=c.reservation_id;
 select to_jsonb(b) into strict before_b from pg_temp.site_billing_accounts b where project_id=r.project_id;
 select refund_id into existing_key from pg_temp.commercial_test_verified_refunds limit 1;
 if existing_key is not null then perform pg_temp.fixture_blocked(format('select pg_temp.commercial_test_record_upgrade_verified_refund(%L,%L,%L,1,%s,%L,%L)',existing_key,c.provider_payment_id,p.provider_order_id,c.amount_minor,'INR',stamp),'refund_identity_conflict');end if;
 result:=pg_temp.commercial_test_record_upgrade_verified_refund(refund_key,c.provider_payment_id,p.provider_order_id,c.amount_minor,c.amount_minor,'INR',stamp);
 if result->>'duplicate' is distinct from 'false' or result->>'entitlement_review_required' is distinct from 'true' then raise exception 'refund record invalid';end if;
 result:=pg_temp.commercial_test_record_upgrade_verified_refund(refund_key,c.provider_payment_id,p.provider_order_id,c.amount_minor,c.amount_minor,'INR',stamp);
 if result->>'duplicate' is distinct from 'true' then raise exception 'refund replay invalid';end if;
 perform pg_temp.fixture_blocked(format('select pg_temp.commercial_test_record_upgrade_verified_refund(%L,%L,%L,1,%s,%L,%L)','rfnd_upgrade_excess',c.provider_payment_id,p.provider_order_id,c.amount_minor,'INR',stamp),'refund_exceeds_capture');
 perform pg_temp.fixture_blocked(format('select pg_temp.commercial_test_record_upgrade_verified_refund(%L,%L,%L,%s,%s,%L,%L)',refund_key,c.provider_payment_id,p.provider_order_id,c.amount_minor,c.amount_minor,'INR',stamp-interval '1 second'),'refund_identity_conflict');
 perform pg_temp.fixture_blocked('delete from pg_temp.commercial_test_upgrade_verified_refunds','commercial_frozen_evidence_immutable');
 if (select count(*) from pg_temp.commercial_test_upgrade_verified_refunds)<>1 or (select to_jsonb(b) from pg_temp.site_billing_accounts b where project_id=r.project_id) is distinct from before_b then raise exception 'refund changed billing or duplicated evidence';end if;
end $fixture$;
select 'upgrade refund evidence passed' result;
rollback;
`);
