-- Growth Studio: private complimentary access lifecycle, Testing001 proposal only.
-- NOT wired to publishing routes, public RPCs, expiry worker or billing yet.
-- Keep paid entitlement, ordinary trial, payment and acquisition ledgers untouched.
create table private.commercial_test_access_passes(
 id uuid primary key default gen_random_uuid(),
 recipient_email text not null check(recipient_email=lower(btrim(recipient_email)) and length(recipient_email) between 3 and 254 and position('@' in recipient_email)>1),
 allowed_package text check(allowed_package in ('tpl_biostudio_v1','tpl_skillbridge_education_v1')),
 duration_hours integer not null check(duration_hours between 1 and 8760),
 claim_by timestamptz,
 reason text not null check(length(btrim(reason)) between 8 and 500),
 created_by uuid not null,
 created_at timestamptz not null,
 check(claim_by is null or claim_by>created_at)
);
create table private.commercial_test_access_bindings(
 account_id uuid primary key, project_id uuid not null, package_id text not null,
 bound_at timestamptz not null, unique(account_id,project_id,package_id)
);
create table private.commercial_test_access_claims(
 pass_id uuid primary key references private.commercial_test_access_passes(id),
 account_id uuid not null, project_id uuid not null, package_id text not null,
 claimed_at timestamptz not null,
 foreign key(account_id,project_id,package_id) references private.commercial_test_access_bindings(account_id,project_id,package_id)
);
create table private.commercial_test_access_periods(
 id uuid primary key default gen_random_uuid(),
 pass_id uuid not null references private.commercial_test_access_claims(pass_id),
 request_id uuid not null unique,
 kind text not null check(kind in ('activation','extension')),
 starts_at timestamptz not null, expires_at timestamptz not null,
 duration_hours integer not null check(duration_hours between 1 and 8760),
 recorded_by uuid not null, recorded_at timestamptz not null,
 reason text not null check(length(btrim(reason)) between 8 and 500),
 check(expires_at=starts_at+make_interval(hours=>duration_hours))
);
create unique index commercial_test_access_one_activation on private.commercial_test_access_periods(pass_id) where kind='activation';
create table private.commercial_test_access_revocations(
 pass_id uuid primary key references private.commercial_test_access_passes(id),
 revoked_by uuid not null, revoked_at timestamptz not null,
 reason text not null check(length(btrim(reason)) between 8 and 500)
);
alter table private.commercial_test_access_passes enable row level security;
alter table private.commercial_test_access_bindings enable row level security;
alter table private.commercial_test_access_claims enable row level security;
alter table private.commercial_test_access_periods enable row level security;
alter table private.commercial_test_access_revocations enable row level security;
revoke all on private.commercial_test_access_passes,private.commercial_test_access_bindings,private.commercial_test_access_claims,private.commercial_test_access_periods,private.commercial_test_access_revocations from public,anon,authenticated,service_role;
create trigger access_pass_immutable before update or delete on private.commercial_test_access_passes for each row execute function private.commercial_test_immutable_evidence();
create trigger access_binding_immutable before update or delete on private.commercial_test_access_bindings for each row execute function private.commercial_test_immutable_evidence();
create trigger access_claim_immutable before update or delete on private.commercial_test_access_claims for each row execute function private.commercial_test_immutable_evidence();
create trigger access_period_immutable before update or delete on private.commercial_test_access_periods for each row execute function private.commercial_test_immutable_evidence();
create trigger access_revocation_immutable before update or delete on private.commercial_test_access_revocations for each row execute function private.commercial_test_immutable_evidence();

-- The invitation ID is not a bearer credential. Only the intended verified
-- account can claim it. The owner can issue a pass before signup.
create function private.commercial_test_issue_access_pass(p_email text,p_package text,p_hours int,p_claim_by timestamptz,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); email text:=lower(btrim(p_email)); at_time timestamptz:=clock_timestamp(); result uuid;
begin
 if email is null or length(email) not between 3 and 254 or email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'access_email_invalid'; end if;
 if p_package is not null and p_package not in ('tpl_biostudio_v1','tpl_skillbridge_education_v1') then raise exception 'access_template_invalid'; end if;
 if p_hours is null or p_hours not between 1 and 8760 then raise exception 'access_duration_invalid'; end if;
 if p_claim_by is not null and (not isfinite(p_claim_by) or p_claim_by<=at_time) then raise exception 'access_claim_deadline_invalid'; end if;
 if p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'access_reason_required'; end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-access-email:'||email,0));
 if exists(select 1 from private.commercial_test_access_passes p where p.recipient_email=email
   and (p.claim_by is null or p.claim_by>at_time)
   and not exists(select 1 from private.commercial_test_access_claims c where c.pass_id=p.id)
   and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=p.id))
 then raise exception 'access_invitation_already_exists'; end if;
 insert into private.commercial_test_access_passes(recipient_email,allowed_package,duration_hours,claim_by,reason,created_by,created_at)
 values(email,p_package,p_hours,p_claim_by,btrim(p_reason),actor,at_time) returning id into result;
 return result;
end $$;
revoke all on function private.commercial_test_issue_access_pass(text,text,int,timestamptz,text) from public,anon,authenticated,service_role;

create function private.commercial_test_claim_access_pass(p_pass uuid,p_draft uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); email text; p private.commercial_test_access_passes%rowtype; c private.commercial_test_access_claims%rowtype; d record; now_at timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise exception 'access_account_unavailable' using errcode='42501'; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'access_requires_read_committed' using errcode='40001'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select lower(btrim(u.email)) into email from auth.users u where u.id=actor and u.email_confirmed_at is not null;
 if email is null then raise exception 'access_invitation_unavailable' using errcode='42501'; end if;
 select * into p from private.commercial_test_access_passes x where x.id=p_pass and x.recipient_email=email;
 if not found then raise exception 'access_invitation_unavailable' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-access-email:'||email,0));
 if exists(select 1 from private.commercial_test_access_revocations where pass_id=p.id) then raise exception 'access_invitation_unavailable' using errcode='42501'; end if;
 select x.project_id,x.package_id into d from public.site_drafts x join public.site_projects s on s.id=x.project_id and s.owner_user_id=actor
 where x.id=p_draft and x.owner_user_id=actor;
 if not found or d.package_id not in ('tpl_biostudio_v1','tpl_skillbridge_education_v1') or (p.allowed_package is not null and p.allowed_package<>d.package_id) then raise exception 'access_site_not_eligible' using errcode='42501'; end if;
 select * into c from private.commercial_test_access_claims x where x.pass_id=p.id;
 if found then
   if (c.account_id,c.project_id,c.package_id) is distinct from (actor,d.project_id,d.package_id) then raise exception 'access_invitation_unavailable' using errcode='42501'; end if;
   return c.pass_id;
 end if;
 now_at:=clock_timestamp();
 if p.claim_by is not null and p.claim_by<=now_at then raise exception 'access_invitation_expired'; end if;
 perform private.commercial_test_assert_new_intent(actor,d.project_id,null);
 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=actor and (b.project_id,b.package_id) is distinct from (d.project_id,d.package_id)) then raise exception 'access_account_already_bound'; end if;
 -- No overlapping unrevoked unstarted or active grants: use owner extension.
 if exists(select 1 from private.commercial_test_access_claims x where x.account_id=actor
  and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=x.pass_id)
  and (not exists(select 1 from private.commercial_test_access_periods z where z.pass_id=x.pass_id)
   or exists(select 1 from private.commercial_test_access_periods z where z.pass_id=x.pass_id and z.expires_at>now_at)))
 then raise exception 'access_existing_pass_requires_resolution'; end if;
 insert into private.commercial_test_access_bindings values(actor,d.project_id,d.package_id,now_at) on conflict(account_id) do nothing;
 insert into private.commercial_test_access_claims values(p.id,actor,d.project_id,d.package_id,now_at);
 return p.id;
end $$;
revoke all on function private.commercial_test_claim_access_pass(uuid,uuid) from public,anon,authenticated,service_role;

-- Called only by a future trusted publication transaction after its exact
-- version/publication write succeeds. Claiming alone grants no access.
create function private.commercial_test_activate_access_pass(p_pass uuid,p_version uuid)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c private.commercial_test_access_claims%rowtype; p private.commercial_test_access_passes%rowtype; t timestamptz; prior timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise exception 'access_account_unavailable' using errcode='42501'; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'access_requires_read_committed' using errcode='40001'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select * into strict c from private.commercial_test_access_claims where pass_id=p_pass and account_id=actor;
 select * into strict p from private.commercial_test_access_passes where id=c.pass_id;
 perform pg_advisory_xact_lock(hashtextextended('commercial-access-email:'||p.recipient_email,0));
 if exists(select 1 from private.commercial_test_access_revocations where pass_id=p_pass) then raise exception 'access_pass_revoked'; end if;
 if not exists(select 1 from public.site_projects s join public.site_publications x on x.project_id=s.id and x.owner_user_id=actor and x.is_published
 join public.site_versions v on v.id=x.version_id and v.project_id=s.id and v.owner_user_id=actor
 where s.id=c.project_id and s.owner_user_id=actor and v.id=p_version and v.package_id=c.package_id
 and private.site_legal_version_access_allowed(s.id,v.id) and private.site_legal_public_access_allowed(s.id))
 then raise exception 'access_publication_not_verified'; end if;
 select expires_at into prior from private.commercial_test_access_periods where pass_id=p_pass and kind='activation';
 if found then return prior; end if;
 t:=clock_timestamp();
 insert into private.commercial_test_access_periods(pass_id,request_id,kind,starts_at,expires_at,duration_hours,recorded_by,recorded_at,reason)
 values(p_pass,p_pass,'activation',t,t+make_interval(hours=>p.duration_hours),p.duration_hours,actor,t,'First successful publication');
 return t+make_interval(hours=>p.duration_hours);
end $$;
revoke all on function private.commercial_test_activate_access_pass(uuid,uuid) from public,anon,authenticated,service_role;

create function private.commercial_test_extend_access_pass(p_pass uuid,p_request uuid,p_hours int,p_reason text)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); c private.commercial_test_access_claims%rowtype; p private.commercial_test_access_passes%rowtype; prior private.commercial_test_access_periods%rowtype; t timestamptz; start_at timestamptz; last_end timestamptz;
begin
 if p_request is null or p_hours is null or p_hours not between 1 and 8760 then raise exception 'access_duration_invalid'; end if;
 if p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'access_reason_required'; end if;
 select * into strict c from private.commercial_test_access_claims where pass_id=p_pass;
 select * into strict p from private.commercial_test_access_passes where id=p_pass;
 perform pg_advisory_xact_lock(hashtextextended(c.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-access-email:'||p.recipient_email,0));
 select * into prior from private.commercial_test_access_periods where request_id=p_request;
 if found then
  if (prior.pass_id,prior.kind,prior.duration_hours,prior.reason) is distinct from (p_pass,'extension',p_hours,btrim(p_reason)) then raise exception 'access_extension_identity_conflict'; end if;
  return prior.expires_at;
 end if;
 if exists(select 1 from private.commercial_test_access_revocations where pass_id=p_pass) then raise exception 'access_pass_revoked'; end if;
 select max(expires_at) into last_end from private.commercial_test_access_periods where pass_id=p_pass;
 if last_end is null then raise exception 'access_not_activated'; end if;
 if not exists(select 1 from public.site_projects s where s.id=c.project_id and s.owner_user_id=c.account_id) then raise exception 'access_site_not_eligible'; end if;
 t:=clock_timestamp();start_at:=greatest(t,last_end);
 if exists(select 1 from private.commercial_test_access_claims x where x.account_id=c.account_id and x.pass_id<>p_pass
 and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=x.pass_id)
 and (not exists(select 1 from private.commercial_test_access_periods z where z.pass_id=x.pass_id)
 or exists(select 1 from private.commercial_test_access_periods z where z.pass_id=x.pass_id and z.expires_at>t))) then raise exception 'access_existing_pass_requires_resolution'; end if;
 insert into private.commercial_test_access_periods(pass_id,request_id,kind,starts_at,expires_at,duration_hours,recorded_by,recorded_at,reason)
 values(p_pass,p_request,'extension',start_at,start_at+make_interval(hours=>p_hours),p_hours,actor,t,btrim(p_reason));
 return start_at+make_interval(hours=>p_hours);
end $$;
revoke all on function private.commercial_test_extend_access_pass(uuid,uuid,int,text) from public,anon,authenticated,service_role;

create function private.commercial_test_revoke_access_pass(p_pass uuid,p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); email text;
begin
 if p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'access_reason_required'; end if;
 select recipient_email into strict email from private.commercial_test_access_passes where id=p_pass;
 perform pg_advisory_xact_lock(hashtextextended('commercial-access-email:'||email,0));
 insert into private.commercial_test_access_revocations values(p_pass,actor,clock_timestamp(),btrim(p_reason)) on conflict(pass_id) do nothing;
 return found;
end $$;
revoke all on function private.commercial_test_revoke_access_pass(uuid,text) from public,anon,authenticated,service_role;

-- This proves only complimentary entitlement, not payment or actual public routing.
-- Future public-access integration must ALSO enforce legal, ownership, release,
-- publication/version and storage checks and OR this proof with paid/trial proof.
create function private.commercial_test_has_access_pass(p_account uuid,p_project uuid,p_package text,p_at timestamptz)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.commercial_test_access_claims c
 join private.commercial_test_access_periods t on t.pass_id=c.pass_id
 join public.site_projects s on s.id=c.project_id and s.owner_user_id=c.account_id
 where c.account_id=p_account and c.project_id=p_project and c.package_id=p_package
 and t.starts_at<=p_at and t.expires_at>p_at
 and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id and r.revoked_at<=p_at))
$$;
revoke all on function private.commercial_test_has_access_pass(uuid,uuid,text,timestamptz) from public,anon,authenticated,service_role;
