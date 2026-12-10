// Synthetic rollback fixture; requires native PostgreSQL validation before installation.
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {readFileSync} from "node:fs";
const base=spawnSync(process.execPath,[fileURLToPath(new URL("./commercial-test-upgrade-review-bridge-fixture.mjs",import.meta.url))],{encoding:"utf8",maxBuffer:4*1024*1024});
if(base.status!==0||base.error)throw Error("Cannot generate review bridge fixture");
const cut=base.stdout.lastIndexOf("rollback;");
if(cut<0||base.stdout.slice(cut).trim()!=="rollback;")throw Error("Review fixture rollback boundary changed");
const remap=s=>s.replace(/\b(?:private|public|auth)\.(?=[a-z_])/g,"pg_temp.").replace(/revoke all on (?:function )?pg_temp\.[^;]+;/g,"");
const proposal=readFileSync(new URL("../../supabase/proposals/commercial-test-upgrade-archive-binding.sql",import.meta.url),"utf8");
process.stdout.write(base.stdout.slice(0,cut)+remap(proposal)+`
do $$declare a pg_temp.commercial_test_upgrade_review_archives%rowtype;j pg_temp.commercial_test_upgrade_review_jobs%rowtype;c pg_temp.commercial_test_upgrade_clearances%rowtype;orphan uuid;begin
 select * into strict a from pg_temp.commercial_test_upgrade_review_archives;
 select * into strict j from pg_temp.commercial_test_upgrade_review_jobs where id=a.job_id;
 select * into strict c from pg_temp.commercial_test_upgrade_clearances where id=a.clearance_id;
 perform pg_temp.commercial_test_require_archived_upgrade_review(j.reservation_id,c.id);
 insert into pg_temp.commercial_test_upgrade_clearances(reservation_id,verified_at,facts,evidence_digest)
 values(c.reservation_id,c.verified_at,c.facts,c.evidence_digest) returning id into orphan;
 perform pg_temp.fixture_blocked(format('select pg_temp.commercial_test_require_archived_upgrade_review(%L,%L)',j.reservation_id,orphan),'commercial_upgrade_archived_review_required');
 perform pg_temp.fixture_blocked(format('select pg_temp.commercial_test_require_archived_upgrade_review(%L,%L)',gen_random_uuid(),c.id),'commercial_upgrade_archived_review_required');
 if exists(select 1 from pg_temp.commercial_test_upgrade_activations) then raise exception 'archive check activated entitlement';end if;
end $$;
set constraints all immediate;
select 'archive binding helper passed' result;
set constraints all deferred;
do $$declare a pg_temp.commercial_test_upgrade_review_archives%rowtype;j pg_temp.commercial_test_upgrade_review_jobs%rowtype;c pg_temp.commercial_test_upgrade_clearances%rowtype;r pg_temp.commercial_test_upgrade_reservations%rowtype;orphan uuid;prior jsonb;result jsonb;replay jsonb;oldpub jsonb;oldacq bigint;begin
 select * into strict a from pg_temp.commercial_test_upgrade_review_archives;
 select * into strict j from pg_temp.commercial_test_upgrade_review_jobs where id=a.job_id;
 select * into strict c from pg_temp.commercial_test_upgrade_clearances where id=a.clearance_id;
 select * into strict r from pg_temp.commercial_test_upgrade_reservations where id=j.reservation_id;
 select to_jsonb(b) into strict prior from pg_temp.site_billing_accounts b where project_id=r.project_id;
 select to_jsonb(p) into strict oldpub from pg_temp.site_publications p where project_id=r.project_id;
 select count(*) into oldacq from pg_temp.commercial_test_acquisitions;
 insert into pg_temp.commercial_test_upgrade_clearances(reservation_id,verified_at,facts,evidence_digest)
 values(c.reservation_id,c.verified_at,c.facts,c.evidence_digest) returning id into orphan;
 perform pg_temp.fixture_blocked(format('select pg_temp.commercial_test_activate_upgrade(%L,%L)',r.id,c.id),'commercial_upgrade_activation_disabled');
 update pg_temp.commercial_test_upgrade_activation_release set enabled=true;
 perform pg_temp.fixture_blocked(format('select pg_temp.commercial_test_activate_upgrade(%L,%L)',r.id,orphan),'commercial_upgrade_archived_review_required');
 if exists(select 1 from pg_temp.commercial_test_upgrade_settlements) or exists(select 1 from pg_temp.commercial_test_upgrade_credit_consumptions) or exists(select 1 from pg_temp.commercial_test_upgrade_activations) or (select to_jsonb(b) from pg_temp.site_billing_accounts b where project_id=r.project_id) is distinct from prior then raise exception 'unarchived activation modified finances';end if;
 begin
 perform pg_temp.commercial_test_activate_upgrade(r.id,c.id);
 set constraints all immediate;
 raise exception 'fixture_archive_abort';
 exception when raise_exception then if sqlerrm<>'fixture_archive_abort' then raise;end if;end;
 if exists(select 1 from pg_temp.commercial_test_upgrade_settlements) or exists(select 1 from pg_temp.commercial_test_upgrade_credit_consumptions) or exists(select 1 from pg_temp.commercial_test_upgrade_activations) or (select to_jsonb(b) from pg_temp.site_billing_accounts b where project_id=r.project_id) is distinct from prior then raise exception 'archived activation survived rollback';end if;
 set constraints all deferred;
 result:=pg_temp.commercial_test_activate_upgrade(r.id,c.id);
 set constraints all immediate;
 if result->>'activated' is distinct from 'true' or result->>'duplicate' is distinct from 'false' or result->>'commission_minor' is distinct from '0' then raise exception 'archived activation result invalid';end if;
 if not exists(select 1 from pg_temp.site_billing_accounts b where b.project_id=r.project_id and b.billing_status='active' and pg_temp.commercial_test_billing_matches_upgrade(b)) or not pg_temp.test_billing_has_verified_capture(r.project_id,r.account_id,clock_timestamp()) then raise exception 'archived activation billing invalid';end if;
 update pg_temp.commercial_test_upgrade_activation_release set enabled=false;
 replay:=pg_temp.commercial_test_activate_upgrade(r.id,c.id);
 if replay->>'duplicate' is distinct from 'true' or (replay-'duplicate') is distinct from (result-'duplicate') then raise exception 'archived activation replay invalid';end if;
 perform pg_temp.fixture_blocked(format('select pg_temp.commercial_test_activate_upgrade(%L,%L)',r.id,orphan),'commercial_upgrade_activation_replay_conflict');
 if (select count(*) from pg_temp.commercial_test_upgrade_activations)<>1 or (select count(*) from pg_temp.commercial_test_acquisitions)<>oldacq or (select to_jsonb(p) from pg_temp.site_publications p where project_id=r.project_id) is distinct from oldpub then raise exception 'archived activation modified unrelated evidence';end if;
end $$;
set constraints all immediate;
select 'archived upgrade activation and atomic rollback passed' result;
rollback;
`);
