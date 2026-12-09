-- REVIEW ONLY. No effective policy is seeded and no publishing behavior changes.
-- Apply only to approved disposable validation environment before any hosted rollout.
begin;
create table private.site_legal_policy_bundles (
  version text primary key check (char_length(version) between 1 and 80),
  content_sha256 text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
  approved_at timestamptz not null,
  effective_at timestamptz not null check (effective_at >= approved_at),
  unique(version,content_sha256)
);
create table private.site_legal_acceptance_settings (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false,
  current_version text references private.site_legal_policy_bundles(version),
  check (not enabled or current_version is not null)
);
insert into private.site_legal_acceptance_settings(singleton,enabled) values(true,false);
-- No IP address, device fingerprint, client timestamp or caller-supplied identity.
-- Retention and deletion/anonymisation require separate legal approval before activation.
create table private.site_legal_acceptances (
  owner_user_id uuid not null,
  project_id uuid not null,
  draft_id uuid not null,
  revision bigint not null check(revision > 0),
  policy_version text not null,
  policy_sha256 text not null,
  accepted_at timestamptz not null default statement_timestamp(),
  primary key(owner_user_id,project_id,draft_id,revision,policy_version),
  foreign key(policy_version,policy_sha256) references private.site_legal_policy_bundles(version,content_sha256)
);
alter table private.site_legal_policy_bundles enable row level security;
alter table private.site_legal_acceptance_settings enable row level security;
alter table private.site_legal_acceptances enable row level security;
revoke all on table private.site_legal_policy_bundles,private.site_legal_acceptance_settings,private.site_legal_acceptances from public,anon,authenticated,service_role;
create function private.record_site_legal_acceptance_internal(p_draft_id uuid,p_revision bigint,p_version text,p_sha256 text,p_accepted boolean)
returns timestamptz language plpgsql security definer set search_path='' as $fn$
declare
  v_owner uuid := auth.uid();
  v_project uuid;
  v_version text;
  v_hash text;
  v_accepted_at timestamptz;
begin
  if v_owner is null or not coalesce(private.is_active_account_for_write(),false) then
    raise exception using errcode='42501',message='site_legal_account_required';
  end if;
  if p_accepted is distinct from true then
    raise exception using errcode='22023',message='site_legal_explicit_acceptance_required';
  end if;
  -- Lock order: existing account lock, settings, draft row. No payment side effects.
  select b.version,b.content_sha256 into v_version,v_hash
    from private.site_legal_acceptance_settings s
    join private.site_legal_policy_bundles b on b.version=s.current_version
   where s.singleton and s.enabled and b.effective_at<=statement_timestamp()
   for share of s,b;
  if not found then raise exception using errcode='55000',message='site_legal_policy_not_released'; end if;
  if p_version is distinct from v_version or p_sha256 is distinct from v_hash then
    raise exception using errcode='22023',message='site_legal_policy_changed';
  end if;
  select d.project_id into v_project from public.site_drafts d
    join public.site_projects p on p.id=d.project_id and p.owner_user_id=d.owner_user_id
   where d.id=p_draft_id and d.owner_user_id=v_owner and d.revision=p_revision
   for share of d;
  if not found then raise exception using errcode='42501',message='site_legal_draft_not_current_or_owned'; end if;
  insert into private.site_legal_acceptances(owner_user_id,project_id,draft_id,revision,policy_version,policy_sha256)
  values(v_owner,v_project,p_draft_id,p_revision,v_version,v_hash)
  on conflict(owner_user_id,project_id,draft_id,revision,policy_version) do nothing;
  select a.accepted_at into strict v_accepted_at from private.site_legal_acceptances a
   where a.owner_user_id=v_owner and a.project_id=v_project and a.draft_id=p_draft_id
     and a.revision=p_revision and a.policy_version=v_version and a.policy_sha256=v_hash;
  return v_accepted_at;
end $fn$;
revoke all on function private.record_site_legal_acceptance_internal(uuid,bigint,text,text,boolean) from public,anon,authenticated,service_role;
-- No public RPC yet: grant/install wrappers only as part of a reviewed activation.
-- Private helper for future authoritative checkout/publish gates. No implicit bypass.
create function private.site_legal_acceptance_confirmed(p_owner uuid,p_project uuid,p_draft uuid,p_revision bigint)
returns boolean language sql stable security definer set search_path='' as $fn$
 select exists (
  select 1 from private.site_legal_acceptance_settings s
   join private.site_legal_policy_bundles b on b.version=s.current_version
   join private.site_legal_acceptances a on a.policy_version=b.version and a.policy_sha256=b.content_sha256
  where s.singleton and s.enabled and b.effective_at<=statement_timestamp()
    and a.owner_user_id=p_owner and a.project_id=p_project and a.draft_id=p_draft and a.revision=p_revision
 );
$fn$;
revoke all on function private.site_legal_acceptance_confirmed(uuid,uuid,uuid,bigint) from public,anon,authenticated,service_role;
commit;
