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
const modules=["commercial-test-upgrade-verified-refunds","commercial-test-refund-lock-order","commercial-test-dispute-evidence","commercial-test-entitlement-reconciliation","commercial-test-entitlement-coverage-assessment","commercial-test-refund-entitlement-owner-read"];
// The historical renewal fixture uses a minimal binding table. Add the remaining
// actual access-pass schema and validator only after the checkout assertions.
const access=readFileSync(new URL("../../supabase/proposals/commercial-test-access-passes.sql",import.meta.url),"utf8");
const accessDDL=access.slice(access.indexOf("create table private.commercial_test_access_passes("),access.indexOf("alter table private.commercial_test_access_passes enable row level security;"));
const binding= /create table private\.commercial_test_access_bindings\([\s\S]*?\n\);/;
if(!binding.test(accessDDL)||!access.includes("create function private.commercial_test_has_access_pass("))throw Error("Access schema anchor changed");
const accessSupport=remap(accessDDL.replace(binding,()=>`alter table private.commercial_test_access_bindings add column bound_at timestamptz not null default clock_timestamp();
alter table private.commercial_test_access_bindings add unique(account_id,project_id,package_id);`))
+remap(access.slice(access.indexOf("create function private.commercial_test_has_access_pass("))).replace("create function pg_temp.commercial_test_has_access_pass(","create or replace function pg_temp.commercial_test_has_access_pass(");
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
-- Fresh ordinary purchase, not an upgrade or a cumulative renewal interval.
set constraints all deferred;
do $fixture$
declare u uuid:=gen_random_uuid(); p uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); q uuid; rr uuid; o uuid;
begin
 insert into pg_temp.users(id,banned_until,raw_app_meta_data) values(u,null,'{}');
 insert into pg_temp.site_projects(id,owner_user_id,name,slug,status) values(p,u,'Synthetic refund reader','refund-owner-reader-fixture','draft');
 insert into pg_temp.site_drafts(id,project_id,owner_user_id,package_id,package_version,schema_version,document) values(d,p,u,'tpl_biostudio_v1','1.0.0',1,'{}');
 perform set_config('bmwfixture.actor',u::text,true);
 update pg_temp.commercial_test_checkout_release set enabled=true;
 update pg_temp.commercial_test_monthly_release set enabled=true;
 q:=(pg_temp.commercial_test_prepare_monthly_quote(d)->>'quote_id')::uuid;
 rr:=(pg_temp.commercial_test_reserve_quote(q,gen_random_uuid())->>'id')::uuid;
 o:=(pg_temp.commercial_test_submit_reservation(q,rr)->>'order_id')::uuid;
 perform pg_temp.fixture_affiliate_capture(o,'refund_owner_reader');
end $fixture$;
set constraints all immediate;
do $fixture$
declare u uuid; p uuid; o pg_temp.site_test_payment_orders%rowtype; s pg_temp.commercial_test_settlements%rowtype; e record; before_b jsonb; before_pub jsonb; stamp timestamptz:=clock_timestamp();
begin
 select id,owner_user_id into strict p,u from pg_temp.site_projects where slug='refund-owner-reader-fixture';
 perform set_config('bmwfixture.actor',u::text,true);
 select * into strict o from pg_temp.site_test_payment_orders where project_id=p;
 select * into strict s from pg_temp.commercial_test_settlements where order_id=o.id;
 select to_jsonb(b) into strict before_b from pg_temp.site_billing_accounts b where project_id=p;
 select to_jsonb(x) into strict before_pub from pg_temp.site_publications x where project_id=p;
 if exists(select 1 from pg_temp.commercial_test_refund_entitlement_release where enabled) then raise exception 'refund release enabled by default';end if;
 select * into strict e from pg_temp.get_my_site_publishing_entitlement(p);
 if e.entitlement_status is distinct from 'active' or e.entitlement_type is distinct from 'paid' then raise exception 'ordinary owner reader baseline failed %',row_to_json(e);end if;
 perform pg_temp.commercial_test_record_verified_refund('rfnd_fixture_reader_partial',o.provider_payment_id,o.provider_order_id,1,o.amount_minor,'INR',stamp);
 update pg_temp.commercial_test_refund_entitlement_release set enabled=true;
 if pg_temp.commercial_test_full_refund_read_hold(u,p,s.starts_at) then raise exception 'partial refund blocked reader';end if;
 perform pg_temp.commercial_test_record_verified_refund('rfnd_fixture_reader_remaining',o.provider_payment_id,o.provider_order_id,o.amount_minor-1,o.amount_minor,'INR',stamp);
 if not pg_temp.commercial_test_full_refund_read_hold(u,p,s.starts_at)
 or not pg_temp.commercial_test_full_refund_read_hold(u,p,s.expires_at-interval '1 microsecond')
 or pg_temp.commercial_test_full_refund_read_hold(u,p,s.expires_at)
 or pg_temp.commercial_test_full_refund_read_hold(gen_random_uuid(),p,s.starts_at) then raise exception 'full refund hold identity or interval incorrect';end if;
 select * into strict e from pg_temp.get_my_site_publishing_entitlement(p);
 if e.entitlement_status is distinct from 'unavailable' or e.entitlement_type is distinct from 'paid' then raise exception 'owner reader did not recognize full refund %',row_to_json(e);end if;
 update pg_temp.commercial_test_refund_entitlement_release set enabled=false;
 select * into strict e from pg_temp.get_my_site_publishing_entitlement(p);
 if e.entitlement_status is distinct from 'active' then raise exception 'disabled release did not preserve baseline';end if;
 if (select to_jsonb(b) from pg_temp.site_billing_accounts b where project_id=p) is distinct from before_b
 or (select to_jsonb(x) from pg_temp.site_publications x where project_id=p) is distinct from before_pub then raise exception 'reader changed billing or publication';end if;
end $fixture$;
select 'PASS: owner entitlement reader default-off release, ordinary full-refund hold, partial refund preservation and rollback' result;
`+accessSupport+`
create temp table if not exists commercial_test_access_publish_release(singleton boolean primary key,enabled boolean not null);
-- Direct synthetic grant rows model independently established complimentary
-- access; this test is not a claim/issuance/activation API test.
do $fixture$
declare u uuid; p uuid; pass uuid:=gen_random_uuid(); e record; at_time timestamptz:=statement_timestamp(); before_b jsonb; before_pub jsonb;
begin
 select id,owner_user_id into strict p,u from pg_temp.site_projects where slug='refund-owner-reader-fixture';
 perform set_config('bmwfixture.actor',u::text,true);
 select to_jsonb(b) into strict before_b from pg_temp.site_billing_accounts b where project_id=p;
 select to_jsonb(x) into strict before_pub from pg_temp.site_publications x where project_id=p;
 update pg_temp.commercial_test_refund_entitlement_release set enabled=true;
 insert into pg_temp.commercial_test_access_passes(id,recipient_email,allowed_package,duration_hours,reason,created_by,created_at)
 values(pass,'refund-fixture@example.invalid','tpl_biostudio_v1',24,'Synthetic independent grant',u,at_time-interval '2 hours');
 insert into pg_temp.commercial_test_access_bindings(account_id,project_id,package_id,bound_at)
 values(u,p,'tpl_biostudio_v1',at_time-interval '1 hour');
 insert into pg_temp.commercial_test_access_claims values(pass,u,p,'tpl_biostudio_v1',at_time-interval '1 hour');
 insert into pg_temp.commercial_test_access_periods(pass_id,request_id,kind,starts_at,expires_at,duration_hours,recorded_by,recorded_at,reason)
 values(pass,gen_random_uuid(),'activation',at_time-interval '1 hour',at_time+interval '23 hours',24,u,at_time-interval '1 hour','Synthetic independent grant');
 if not pg_temp.commercial_test_has_access_pass(u,p,'tpl_biostudio_v1',at_time)
 or pg_temp.commercial_test_has_access_pass(u,p,'tpl_skillbridge_education_v1',at_time) then raise exception 'complimentary grant binding failed';end if;
 select * into strict e from pg_temp.get_my_site_publishing_entitlement(p);
 if e.entitlement_status is distinct from 'active' or e.entitlement_type is distinct from 'complimentary' then raise exception 'full refund overrode independent grant %',row_to_json(e);end if;
 insert into pg_temp.commercial_test_access_revocations values(pass,u,at_time,'Synthetic grant revocation');
 select * into strict e from pg_temp.get_my_site_publishing_entitlement(p);
 if e.entitlement_status is distinct from 'unavailable' or e.entitlement_type is distinct from 'paid' then raise exception 'revoked grant bypassed refund restriction %',row_to_json(e);end if;
 update pg_temp.commercial_test_refund_entitlement_release set enabled=false;
 if (select to_jsonb(b) from pg_temp.site_billing_accounts b where project_id=p) is distinct from before_b
 or (select to_jsonb(x) from pg_temp.site_publications x where project_id=p) is distinct from before_pub then raise exception 'complimentary fallback changed billing or publication';end if;
end $fixture$;
select 'PASS: actual access-pass validator preserves independent complimentary coverage and rejects revoked grant' result;

-- The financial fixture mocks legal policy; test its visibility and publishing
-- integration contract here, not the legal policy implementation itself.
create or replace function pg_temp.site_legal_version_access_allowed(uuid,uuid) returns boolean language sql as $$select true$$;
create or replace function pg_temp.site_legal_action_allowed(uuid,uuid,uuid,bigint) returns boolean language sql as $$select true$$;
create temp table if not exists site_billing_enforcement_settings(singleton boolean primary key,public_enforcement_enabled boolean not null);
insert into pg_temp.site_billing_enforcement_settings values(true,false) on conflict(singleton) do update set public_enforcement_enabled=false;
`+remap(readFileSync(new URL("../../supabase/proposals/commercial-test-refund-entitlement-publication.sql",import.meta.url),"utf8"))+`
do $fixture$
declare u uuid; p uuid; d pg_temp.site_drafts%rowtype; before_versions bigint; before_pub jsonb; before_b jsonb; pass uuid;
begin
 select id,owner_user_id into strict p,u from pg_temp.site_projects where slug='refund-owner-reader-fixture';
 perform set_config('bmwfixture.actor',u::text,true);
 select * into strict d from pg_temp.site_drafts where project_id=p;
 select count(*) into before_versions from pg_temp.site_versions where project_id=p;
 select to_jsonb(x) into strict before_pub from pg_temp.site_publications x where project_id=p;
 select to_jsonb(b) into strict before_b from pg_temp.site_billing_accounts b where project_id=p;
 if not pg_temp.site_project_has_preview_entitlement(p) or not pg_temp.site_project_has_public_entitlement(p) then raise exception 'disabled refund release changed existing visibility';end if;
 update pg_temp.commercial_test_refund_entitlement_release set enabled=true;
 if pg_temp.site_project_has_preview_entitlement(p) or pg_temp.site_project_has_public_entitlement(p) then raise exception 'refunded site still publicly accessible';end if;
 perform pg_temp.fixture_blocked(format('select pg_temp.publish_site_version_internal(%L,%s)',d.id,d.revision),'commercial_full_refund_publishing_restricted');
 if (select count(*) from pg_temp.site_versions where project_id=p)<>before_versions then raise exception 'blocked publish created version';end if;
 -- A separate active pass is sufficient; the revoked pass remains immutable.
 pass:=gen_random_uuid();
 insert into pg_temp.commercial_test_access_passes(id,recipient_email,allowed_package,duration_hours,reason,created_by,created_at)
 values(pass,'refund-fixture@example.invalid',d.package_id,24,'Second synthetic grant',u,clock_timestamp());
 insert into pg_temp.commercial_test_access_claims values(pass,u,p,d.package_id,clock_timestamp());
 insert into pg_temp.commercial_test_access_periods(pass_id,request_id,kind,starts_at,expires_at,duration_hours,recorded_by,recorded_at,reason)
 values(pass,gen_random_uuid(),'activation',statement_timestamp()-interval '1 hour',statement_timestamp()+interval '23 hours',24,u,clock_timestamp(),'Second synthetic grant');
 if not pg_temp.site_project_has_preview_entitlement(p) or not pg_temp.site_project_has_public_entitlement(p) then raise exception 'independent grant lost public visibility';end if;
 -- The prior revoked grant must not be revived; this is a new pass.
 if (select to_jsonb(b) from pg_temp.site_billing_accounts b where project_id=p) is distinct from before_b
 or (select to_jsonb(x) from pg_temp.site_publications x where project_id=p) is distinct from before_pub then raise exception 'refund guard changed stored records';end if;
 update pg_temp.commercial_test_refund_entitlement_release set enabled=false;
end $fixture$;
select 'PASS: refund visibility and publishing write guard, release off compatibility and complimentary fallback' result;
`+remap(readFileSync(new URL("../../supabase/proposals/commercial-test-refund-entitlement-renewal-chain.sql",import.meta.url),"utf8"))+`
-- Create an independent ordinary renewal chain without complimentary grants.
set constraints all deferred;
do $fixture$
declare u uuid:=gen_random_uuid(); p uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); q uuid; rr uuid; o uuid;
begin
 insert into pg_temp.users(id,banned_until,raw_app_meta_data) values(u,null,'{}');
 insert into pg_temp.site_projects(id,owner_user_id,name,slug,status) values(p,u,'Synthetic chain','refund-renewal-chain-fixture','draft');
 insert into pg_temp.site_drafts(id,project_id,owner_user_id,package_id,package_version,schema_version,document) values(d,p,u,'tpl_biostudio_v1','1.0.0',1,'{}');
 perform set_config('bmwfixture.actor',u::text,true);
 q:=(pg_temp.commercial_test_prepare_monthly_quote(d)->>'quote_id')::uuid;
 rr:=(pg_temp.commercial_test_reserve_quote(q,gen_random_uuid())->>'id')::uuid;
 o:=(pg_temp.commercial_test_submit_reservation(q,rr)->>'order_id')::uuid;
 perform pg_temp.fixture_affiliate_capture(o,'refund_chain_first');
 q:=(pg_temp.commercial_test_prepare_monthly_quote(d)->>'quote_id')::uuid;
 rr:=(pg_temp.commercial_test_reserve_quote(q,gen_random_uuid())->>'id')::uuid;
 o:=(pg_temp.commercial_test_submit_reservation(q,rr)->>'order_id')::uuid;
 perform pg_temp.fixture_affiliate_capture(o,'refund_chain_second');
end $fixture$;
set constraints all immediate;
do $fixture$
declare u uuid; p uuid; o pg_temp.site_test_payment_orders%rowtype; s pg_temp.commercial_test_settlements%rowtype; n pg_temp.commercial_test_settlements%rowtype; e record;
begin
 select id,owner_user_id into strict p,u from pg_temp.site_projects where slug='refund-renewal-chain-fixture';
 perform set_config('bmwfixture.actor',u::text,true);
 select * into strict o from pg_temp.site_test_payment_orders where project_id=p and provider_payment_id='pay_aff_refund_chain_first';
 select * into strict s from pg_temp.commercial_test_settlements where order_id=o.id;
 select * into strict n from pg_temp.commercial_test_settlements where prior_provider_order_id=s.provider_order_id;
 if n.starts_at is distinct from s.expires_at then raise exception 'chain fixture missing contiguous renewal';end if;
 perform pg_temp.commercial_test_record_verified_refund('rfnd_fixture_chain_first',o.provider_payment_id,o.provider_order_id,o.amount_minor,o.amount_minor,'INR',clock_timestamp());
 if pg_temp.commercial_test_full_refund_read_hold(u,p,s.starts_at) then raise exception 'disabled chain hold active';end if;
 update pg_temp.commercial_test_refund_entitlement_release set enabled=true;
 if not pg_temp.commercial_test_full_refund_read_hold(u,p,s.starts_at)
 or not pg_temp.commercial_test_full_refund_read_hold(u,p,s.expires_at-interval '1 microsecond')
 or pg_temp.commercial_test_full_refund_read_hold(u,p,n.starts_at)
 or pg_temp.commercial_test_full_refund_read_hold(u,p,n.expires_at-interval '1 microsecond')
 or pg_temp.commercial_test_full_refund_read_hold(u,p,n.expires_at)
 or pg_temp.commercial_test_full_refund_read_hold(gen_random_uuid(),p,s.starts_at)
 then raise exception 'linked refund chain boundary incorrect';end if;
 select * into strict e from pg_temp.get_my_site_publishing_entitlement(p);
 if e.entitlement_status is distinct from 'unavailable' or pg_temp.site_project_has_public_entitlement(p) then raise exception 'future renewal concealed refunded current period';end if;
 update pg_temp.commercial_test_refund_entitlement_release set enabled=false;
end $fixture$;
select 'PASS: linked renewal chain restricts only refunded interval and preserves separately paid future renewal' result;
`+(()=>{
 const src=readFileSync(new URL("../../supabase/proposals/commercial-test-access-publishing.sql",import.meta.url),"utf8");
 const extract=name=>{const start=src.indexOf(name);if(start<0)throw Error("expiry function missing");const end=src.indexOf("$function$;",start);if(end<0)throw Error("expiry function boundary missing");return src.slice(start,end+"$function$;".length)};
 const h=src.indexOf("create function private.commercial_test_expire_access_publications_internal(");
 const e=src.indexOf("revoke all on function private.commercial_test_expire_access_publications_internal",h);
 if(h<0||e<0)throw Error("access expiry helper missing");
 return remap(src.slice(h,e)+extract("CREATE OR REPLACE FUNCTION public.expire_site_publication_entitlements("));
})()+`
-- Refund visibility is reversible at the next independent paid boundary.
-- Do not convert a temporary refund hold into persistent draft/paused flags.
do $fixture$
declare u uuid; p uuid; n pg_temp.commercial_test_settlements%rowtype; b0 jsonb; pub0 jsonb; project0 jsonb;
begin
 select id,owner_user_id into strict p,u from pg_temp.site_projects where slug='refund-renewal-chain-fixture';
 select s.* into strict n from pg_temp.commercial_test_settlements s join pg_temp.site_test_payment_orders o on o.id=s.order_id where o.project_id=p and o.provider_payment_id='pay_aff_refund_chain_second';
 select to_jsonb(b) into strict b0 from pg_temp.site_billing_accounts b where project_id=p;
 select to_jsonb(s) into strict pub0 from pg_temp.site_publications s where project_id=p;
 select to_jsonb(s) into strict project0 from pg_temp.site_projects s where id=p;
 update pg_temp.commercial_test_refund_entitlement_release set enabled=true;
 if not pg_temp.commercial_test_full_refund_read_hold(u,p,clock_timestamp()) then raise exception 'expected current refund hold before expiry sweep';end if;
 perform pg_temp.expire_site_publication_entitlements(clock_timestamp(),2000);
 if (select to_jsonb(b) from pg_temp.site_billing_accounts b where project_id=p) is distinct from b0
 or (select to_jsonb(s) from pg_temp.site_publications s where project_id=p) is distinct from pub0
 or (select to_jsonb(s) from pg_temp.site_projects s where id=p) is distinct from project0 then raise exception 'expiry sweep destroyed future paid coverage';end if;
 if pg_temp.commercial_test_full_refund_read_hold(u,p,n.starts_at) then raise exception 'future paid coverage remains held';end if;
 update pg_temp.commercial_test_refund_entitlement_release set enabled=false;
end $fixture$;
select 'PASS: actual expiry worker preserves stored publication and future renewal during temporary refund hold' result;
rollback;
`);
