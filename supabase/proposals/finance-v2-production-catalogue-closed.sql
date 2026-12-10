-- PROPOSAL ONLY. Catalogue configuration cannot grant access or create provider orders.
-- Apply only to the reviewed Production baseline with legacy Live checkout closed.
-- Do not copy Test Mode rows, switches or secrets. No initial prices are seeded.
do $$begin
 if to_regclass('private.site_live_checkout_release_settings') is null
 or to_regprocedure('private.is_platform_owner_aal2()') is null
 or to_regprocedure('private.is_active_account_for_write()') is null then raise exception 'production catalogue prerequisite missing';end if;
 if not exists(select 1 from private.site_live_checkout_release_settings where singleton and not enabled)
 or not exists(select 1 from private.site_live_upgrade_release_settings where singleton and not enabled) then raise exception 'legacy live payment lane must be closed before catalogue installation';end if;
 if to_regclass('private.finance_v2_plans') is not null or to_regclass('private.finance_v2_plan_revisions') is not null then raise exception 'finance catalogue already exists; reconcile before installing';end if;
end $$;
-- Finance V2 foundation. Install only after reviewed rehearsal.
-- No old financial rows, functions, entitlements or settings are changed.
-- This is a catalogue only: it cannot create payments or grant publishing.
create table private.finance_v2_plans (
 id uuid primary key default gen_random_uuid(),
 package_id text not null check(package_id in ('tpl_biostudio_v1','tpl_skillbridge_education_v1')),
 created_by uuid not null,
 created_at timestamptz not null default clock_timestamp()
);
create table private.finance_v2_plan_revisions (
 plan_id uuid not null references private.finance_v2_plans(id),
 revision integer not null check(revision>0),
 label text not null check(char_length(btrim(label)) between 2 and 60),
 days integer not null check(days between 1 and 3650),
 amount_minor integer not null check(amount_minor between 1000 and 10000000),
 first_amount_minor integer check(first_amount_minor between 1000 and amount_minor),
 affiliate_bps integer not null check(affiliate_bps between 0 and 5000),
 enabled boolean not null,
 reason text not null check(char_length(btrim(reason)) between 8 and 500),
 changed_by uuid not null,
 changed_at timestamptz not null default clock_timestamp(),
 primary key(plan_id,revision)
);
alter table private.finance_v2_plans enable row level security;
alter table private.finance_v2_plan_revisions enable row level security;
revoke all on private.finance_v2_plans,private.finance_v2_plan_revisions from public,anon,authenticated,service_role;

create function private.finance_v2_require_owner() returns uuid
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or not coalesce(private.is_platform_owner_aal2(),false) or not coalesce(private.is_active_account_for_write(),false) or (auth.jwt()->>'aal') is distinct from 'aal2' then
  raise exception 'finance_v2_owner_mfa_required' using errcode='42501';
 end if;
 return actor;
end $$;
revoke all on function private.finance_v2_require_owner() from public,anon,authenticated,service_role;

create function public.finance_v2_owner_save_plan(
 p_id uuid,p_expected_revision integer,p_package text,p_label text,p_days integer,p_amount_minor integer,
 p_first_amount_minor integer,p_affiliate_bps integer,p_enabled boolean,p_reason text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); plan uuid:=p_id; current_revision integer; current_package text; next_revision integer;
begin
 if p_package is null or p_package not in ('tpl_biostudio_v1','tpl_skillbridge_education_v1')
 or not exists(select 1 from public.site_package_releases where package_id=p_package and is_active)
 then raise exception 'finance_v2_invalid_template' using errcode='22023'; end if;
 if p_label is null or char_length(btrim(p_label)) not between 2 and 60 or p_days is null or p_days not between 1 and 3650
 or p_amount_minor is null or p_amount_minor not between 1000 and 10000000
 or (p_first_amount_minor is not null and p_first_amount_minor not between 1000 and p_amount_minor)
 or p_affiliate_bps is null or p_affiliate_bps not between 0 and 5000 or p_enabled is null
 or p_reason is null or char_length(btrim(p_reason)) not between 8 and 500 then
  raise exception 'finance_v2_invalid_plan' using errcode='22023';
 end if;
 -- Serialize edits by template; one published offer per duration and template.
 perform pg_advisory_xact_lock(hashtextextended('finance_v2_catalogue:'||p_package,0));
 if plan is null then
  if p_expected_revision is distinct from 0 then raise exception 'finance_v2_revision_conflict' using errcode='40001';end if;
  insert into private.finance_v2_plans(package_id,created_by) values(p_package,actor) returning id into plan;
  next_revision:=1;
 else
  select package_id into current_package from private.finance_v2_plans where id=plan for update;
  if not found or current_package is distinct from p_package then raise exception 'finance_v2_plan_not_found' using errcode='22023';end if;
  select max(revision) into current_revision from private.finance_v2_plan_revisions where plan_id=plan;
  if current_revision is distinct from p_expected_revision then raise exception 'finance_v2_revision_conflict' using errcode='40001';end if;
  next_revision:=current_revision+1;
 end if;
 if p_enabled and exists(
  select 1 from private.finance_v2_plans p
  cross join lateral(select v.days,v.enabled from private.finance_v2_plan_revisions v where v.plan_id=p.id order by v.revision desc limit 1) v
  where p.package_id=p_package and p.id<>plan and v.enabled and v.days=p_days
 ) then raise exception 'finance_v2_duplicate_active_duration' using errcode='23505';end if;
 insert into private.finance_v2_plan_revisions(plan_id,revision,label,days,amount_minor,first_amount_minor,affiliate_bps,enabled,reason,changed_by)
 values(plan,next_revision,btrim(p_label),p_days,p_amount_minor,p_first_amount_minor,p_affiliate_bps,p_enabled,btrim(p_reason),actor);
 return jsonb_build_object('id',plan,'revision',next_revision);
end $$;
revoke all on function public.finance_v2_owner_save_plan(uuid,integer,text,text,integer,integer,integer,integer,boolean,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_save_plan(uuid,integer,text,text,integer,integer,integer,integer,boolean,text) to authenticated;

create function public.finance_v2_owner_catalogue() returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform private.finance_v2_require_owner();
 return coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'package_id',p.package_id,'revision',v.revision,'label',v.label,'days',v.days,'amount_minor',v.amount_minor,'first_amount_minor',v.first_amount_minor,'affiliate_bps',v.affiliate_bps,'enabled',v.enabled,'reason',v.reason,'changed_at',v.changed_at) order by p.package_id,v.days,p.id)
 from private.finance_v2_plans p cross join lateral(select * from private.finance_v2_plan_revisions r where r.plan_id=p.id order by revision desc limit 1) v),'[]'::jsonb);
end $$;
revoke all on function public.finance_v2_owner_catalogue() from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_catalogue() to authenticated;

create function public.finance_v2_catalogue(p_package text) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 if p_package is null or p_package not in ('tpl_biostudio_v1','tpl_skillbridge_education_v1') then raise exception 'finance_v2_invalid_template' using errcode='22023';end if;
 return jsonb_build_object('currency','INR','package_id',p_package,'payment_enabled',false,'plans',coalesce((
  select jsonb_agg(jsonb_build_object('id',p.id,'revision',v.revision,'label',v.label,'days',v.days,'amount_minor',v.amount_minor,'first_amount_minor',v.first_amount_minor) order by v.days,p.id)
  from private.finance_v2_plans p cross join lateral(select * from private.finance_v2_plan_revisions r where r.plan_id=p.id order by revision desc limit 1) v
  where p.package_id=p_package and v.enabled and exists(select 1 from public.site_package_releases s where s.package_id=p.package_id and s.is_active)
 ),'[]'::jsonb));
end $$;
revoke all on function public.finance_v2_catalogue(text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_catalogue(text) to authenticated;


-- Revisions and plan identity are append-only, including administrative writes.
create function private.finance_v2_catalogue_immutable() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'finance_v2_catalogue_immutable' using errcode='23514';end $$;
revoke all on function private.finance_v2_catalogue_immutable() from public,anon,authenticated,service_role;
create trigger finance_v2_plan_identity_immutable before update or delete on private.finance_v2_plans for each row execute function private.finance_v2_catalogue_immutable();
create trigger finance_v2_plan_revision_immutable before update or delete on private.finance_v2_plan_revisions for each row execute function private.finance_v2_catalogue_immutable();
