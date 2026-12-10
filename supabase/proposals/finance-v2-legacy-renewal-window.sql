-- Proposed carryover calculation. Internal read-only helper; does not issue access.
-- Installation requires finance-v2-legacy-renewal-anchor.sql first.
-- p_at must be the trusted settlement statement timestamp, never a browser value.
create function private.finance_v2_legacy_renewal_window(p_project uuid,p_actor uuid,p_package text,p_days integer,p_at timestamptz)
returns jsonb language sql stable set search_path='' as $$
 with source as (
  select private.finance_v2_legacy_anchor(p_project,p_actor,p_at) as anchor
  where p_at is not null and isfinite(p_at) and p_days between 1 and 3650
  and p_package in ('tpl_biostudio_v1','tpl_skillbridge_education_v1')
 ), period as (
  select anchor,greatest(p_at,(anchor->>'expires_at')::timestamptz) as starts_at
  from source where anchor is not null and anchor->>'package_id'=p_package
  and isfinite((anchor->>'expires_at')::timestamptz)
 )
 select jsonb_build_object('anchor',anchor,'starts_at',starts_at,
  'expires_at',starts_at+make_interval(hours=>p_days*24),
  'coverage_starts_at',p_at,'duration_days',p_days,'currency','INR')
 from period;
$$;
revoke all on function private.finance_v2_legacy_renewal_window(uuid,uuid,text,integer,timestamptz) from public,anon,authenticated,service_role;
-- A window is not payment proof, release approval, or a settlement.
-- At conversion the old mirror must be retained as immutable evidence and
-- the window recomputed inside the locked settlement transaction.
-- Upgraded records still require source-credit verification, and future
-- refunds/disputes must not silently erase or resurrect inherited time.
