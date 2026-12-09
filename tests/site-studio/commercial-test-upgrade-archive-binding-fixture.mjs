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
rollback;
`);
