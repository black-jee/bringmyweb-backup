-- DISPOSABLE ONLY. Scoped Testing001 catalog replay, 2026-12-12.
-- Exact observed target table shapes, constraints, policies, grants, triggers
-- and 15 inspected functions. Parent relations and JWT/payment-proof inputs
-- are synthetic. Project/version/publication and selected guard-parent DDL, ACL
-- and policies now match the observed catalog; their unrelated write triggers,
-- auth/profiles, billing and capture/refund dependencies are not fully replayed.
begin;
do $$begin
 if current_database()<>'bringmyweb_acl_fixture' or current_setting('server_version_num')::int not between 170000 and 179999 or to_regnamespace('private') is not null or to_regnamespace('auth') is not null then raise exception 'Fresh disposable PostgreSQL 17 required';end if;
end$$;
set local search_path=public,pg_catalog;
create role anon nologin nosuperuser nobypassrls;
create role authenticated nologin nosuperuser nobypassrls;
create role service_role nologin nosuperuser nobypassrls;
create schema private;create schema auth;
grant usage on schema public,private,auth to anon,authenticated,service_role;
create table auth.users(id uuid primary key,banned_until timestamptz,raw_app_meta_data jsonb);
create table public.profiles(id uuid primary key references auth.users(id),platform_role text);
create table private.account_deletion_jobs(user_id uuid primary key,object_paths text[] not null default '{}'::text[],created_at timestamptz not null default now(),site_asset_paths text[] not null default '{}'::text[],storage_cleanup_completed_at timestamptz,storage_cleanup_manifest_md5 text);
alter table private.account_deletion_jobs enable row level security;
revoke all on private.account_deletion_jobs from public,anon,authenticated,service_role;
create table public.events(id uuid primary key);
create table public.organizers(id uuid primary key);
create table public.site_projects(id uuid primary key default gen_random_uuid(),owner_user_id uuid not null references auth.users(id) on delete cascade,name text not null check(char_length(name) between 1 and 80),slug text not null unique,status text not null default 'draft' check(status in ('draft','published','archived')),created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table public.site_package_releases(package_id text not null,package_version text not null,schema_version integer not null check(schema_version>0),is_active boolean not null default true,created_at timestamptz not null default now(),primary key(package_id,package_version,schema_version));
alter table public.site_package_releases enable row level security;
revoke all on public.site_package_releases from public,anon,authenticated,service_role;
grant select on public.site_package_releases to anon,authenticated;
grant all privileges on public.site_package_releases to service_role;
create policy "active site packages are readable" on public.site_package_releases for select to anon,authenticated using(is_active=true);
create table public.site_versions(id uuid primary key default gen_random_uuid(),project_id uuid not null references public.site_projects(id) on delete cascade,owner_user_id uuid not null references auth.users(id) on delete cascade,version_number integer not null check(version_number>0),package_id text not null,package_version text not null,schema_version integer not null,document jsonb not null check(jsonb_typeof(document)='object'),created_at timestamptz not null default now(),unique(project_id,version_number),foreign key(package_id,package_version,schema_version) references public.site_package_releases(package_id,package_version,schema_version));
create table public.site_publications(project_id uuid primary key references public.site_projects(id) on delete cascade,version_id uuid not null references public.site_versions(id),owner_user_id uuid not null references auth.users(id) on delete cascade,is_published boolean not null default true,published_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table public.site_privacy_config_versions(id uuid primary key);
create table public.site_billing_accounts(project_id uuid primary key,owner_user_id uuid,billing_status text,trial_ends_at timestamptz,cancelled_at timestamptz,billing_period_end timestamptz,pricing_version text);
create table private.site_legal_cases(case_id uuid primary key default gen_random_uuid(),project_id uuid not null,reason_code text not null check(reason_code in ('copyright','phishing','fraud','malware','legal_order','other_unlawful_content')),receipt_reference text not null unique check(char_length(btrim(receipt_reference)) between 3 and 120 and receipt_reference !~ '[[:cntrl:]]'),received_at timestamptz not null,registered_at timestamptz not null default clock_timestamp(),registered_by uuid not null,review_deadline timestamptz,review_status text not null default 'received' check(review_status in ('received','reviewing','restricted','appeal_pending','closed')),review_revision bigint not null default 0 check(review_revision>=0),unique(case_id,project_id,reason_code),check(received_at<=registered_at),check(review_deadline is null or review_deadline>=received_at));
create table private.site_legal_restrictions(case_id uuid primary key,project_id uuid not null,reason_code text not null check(reason_code in ('copyright','phishing','fraud','malware','legal_order','other_unlawful_content')),opened_by uuid not null,opened_at timestamptz not null default clock_timestamp(),decision_reference text not null check(char_length(btrim(decision_reference)) between 3 and 120),released_by uuid,released_at timestamptz,release_reference text check(release_reference is null or char_length(btrim(release_reference)) between 3 and 120),foreign key(case_id,project_id,reason_code) references private.site_legal_cases(case_id,project_id,reason_code) on delete restrict,check((released_at is null and released_by is null and release_reference is null) or (released_at is not null and released_by is not null and release_reference is not null and released_at>=opened_at)));
alter table private.site_legal_cases enable row level security;
alter table private.site_legal_restrictions enable row level security;
revoke all on private.site_legal_cases,private.site_legal_restrictions from public,anon,authenticated,service_role;
create table private.site_legal_publication_holds(version_id uuid primary key references public.site_versions(id) on delete cascade,project_id uuid not null,held_at timestamptz not null default clock_timestamp(),reason text not null check(reason='acceptance_not_confirmed'));
alter table private.site_legal_publication_holds enable row level security;
revoke all on private.site_legal_publication_holds from public,anon,authenticated,service_role;
create table private.commercial_test_access_bindings(project_id uuid);
create table private.site_billing_enforcement_settings(singleton boolean primary key default true check(singleton is true),public_enforcement_enabled boolean not null default false,updated_at timestamptz not null default now(),private_asset_delivery_enabled boolean not null default false,preview_publishing_enabled boolean not null default false);
alter table private.site_billing_enforcement_settings enable row level security;
revoke all on private.site_billing_enforcement_settings from public,anon,authenticated,service_role;
create table private.site_customer_support_settings(singleton boolean primary key default true check(singleton),enabled boolean not null default false,updated_at timestamptz not null default statement_timestamp(),threads_enabled boolean not null default false,intelligence_enabled boolean not null default false);
alter table private.site_customer_support_settings enable row level security;
revoke all on private.site_customer_support_settings from public,anon,authenticated,service_role;
create policy site_customer_support_settings_deny_direct_access on private.site_customer_support_settings for all to public using(false) with check(false);
create table private.site_enquiry_rate_limits(project_id uuid not null references public.site_projects(id) on delete cascade,window_started_at timestamptz not null,request_count integer not null default 1 check(request_count between 1 and 20),primary key(project_id,window_started_at));
alter table private.site_enquiry_rate_limits enable row level security;
revoke all on private.site_enquiry_rate_limits from public,anon,authenticated,service_role;
create table private.fixture_payment_proofs(project_id uuid primary key,capture boolean,trial boolean,access_pass boolean,refund_hold boolean,refund_gate boolean);
create function auth.uid() returns uuid language sql stable set search_path='' as $$select nullif(current_setting('fixture.actor',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql stable set search_path='' as $$select jsonb_build_object('aal',nullif(current_setting('fixture.aal',true),''))$$;
-- These five proof functions are synthetic input providers, not financial proof.
create function private.commercial_test_has_access_pass(uuid,uuid,text,timestamptz) returns boolean language sql stable as $$select coalesce((select access_pass from private.fixture_payment_proofs where project_id=$2),false)$$;
create function private.test_billing_has_trial_proof(uuid,uuid,timestamptz) returns boolean language sql stable as $$select coalesce((select trial from private.fixture_payment_proofs where project_id=$1),false)$$;
create function private.test_billing_has_verified_capture(uuid,uuid,timestamptz) returns boolean language sql stable as $$select coalesce((select capture from private.fixture_payment_proofs where project_id=$1),false)$$;
create function private.commercial_test_full_refund_read_hold(uuid,uuid,timestamptz) returns boolean language sql stable as $$select coalesce((select refund_hold from private.fixture_payment_proofs where project_id=$2),false)$$;
create function private.finance_v2_refund_publication_gate(uuid,uuid,text,timestamptz) returns boolean language sql stable as $$select coalesce((select refund_gate from private.fixture_payment_proofs where project_id=$2),false)$$;
alter table public.site_projects enable row level security;
alter table public.site_versions enable row level security;
alter table public.site_publications enable row level security;
revoke all on public.site_projects,public.site_versions,public.site_publications from public,anon,authenticated,service_role;
grant select on public.site_projects,public.site_versions,public.site_publications to authenticated;
grant all privileges on public.site_projects,public.site_versions to service_role;
grant select on public.site_publications to service_role;
-- Read-path replay only. The observed project delete, version R2/privacy,
-- and publication trial/legal write triggers require their own exact trees.

create table public."organizer_event_access" (
 "id" uuid not null default gen_random_uuid(),
 "user_id" uuid not null,
 "event_id" uuid not null,
 "access_level" text not null default 'editor'::text,
 "granted_by" uuid not null,
 "created_at" timestamp with time zone not null default now()
);
alter table public."organizer_event_access" add constraint "organizer_event_access_access_level_check" CHECK ((access_level = ANY (ARRAY['viewer'::text, 'editor'::text])));
alter table public."organizer_event_access" add constraint "organizer_event_access_event_id_fkey" FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE;
alter table public."organizer_event_access" add constraint "organizer_event_access_granted_by_fkey" FOREIGN KEY (granted_by) REFERENCES profiles(id);
alter table public."organizer_event_access" add constraint "organizer_event_access_pkey" PRIMARY KEY (id);
alter table public."organizer_event_access" add constraint "organizer_event_access_user_id_event_id_key" UNIQUE (user_id, event_id);
alter table public."organizer_event_access" add constraint "organizer_event_access_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public."organizer_event_access" enable row level security;
grant SELECT on public."organizer_event_access" to authenticated;
grant SELECT on public."organizer_event_access" to service_role;
grant INSERT on public."organizer_event_access" to authenticated;
grant INSERT on public."organizer_event_access" to service_role;
grant UPDATE on public."organizer_event_access" to authenticated;
grant UPDATE on public."organizer_event_access" to service_role;
grant DELETE on public."organizer_event_access" to authenticated;
grant DELETE on public."organizer_event_access" to service_role;
grant TRUNCATE on public."organizer_event_access" to authenticated;
grant TRUNCATE on public."organizer_event_access" to service_role;
grant REFERENCES on public."organizer_event_access" to authenticated;
grant REFERENCES on public."organizer_event_access" to service_role;
grant TRIGGER on public."organizer_event_access" to authenticated;
grant TRIGGER on public."organizer_event_access" to service_role;

create table public."platform_finance_entries" (
 "id" uuid not null default gen_random_uuid(),
 "entry_type" text not null,
 "category" text not null,
 "amount_paise" bigint not null,
 "note" text not null default ''::text,
 "organizer_id" uuid,
 "recorded_by" uuid not null,
 "created_at" timestamp with time zone not null default now()
);
alter table public."platform_finance_entries" add constraint "platform_finance_entries_amount_paise_check" CHECK ((amount_paise > 0));
alter table public."platform_finance_entries" add constraint "platform_finance_entries_category_check" CHECK ((category = ANY (ARRAY['subscription'::text, 'founding-pilot'::text, 'other-income'::text, 'infrastructure'::text, 'payment-fee'::text, 'refund'::text, 'development'::text, 'other-expense'::text])));
alter table public."platform_finance_entries" add constraint "platform_finance_entries_entry_type_check" CHECK ((entry_type = ANY (ARRAY['income'::text, 'expense'::text])));
alter table public."platform_finance_entries" add constraint "platform_finance_entries_note_check" CHECK ((char_length(note) <= 500));
alter table public."platform_finance_entries" add constraint "platform_finance_entries_organizer_id_fkey" FOREIGN KEY (organizer_id) REFERENCES organizers(id) ON DELETE SET NULL;
alter table public."platform_finance_entries" add constraint "platform_finance_entries_pkey" PRIMARY KEY (id);
alter table public."platform_finance_entries" enable row level security;
grant SELECT on public."platform_finance_entries" to authenticated;
grant SELECT on public."platform_finance_entries" to service_role;
grant INSERT on public."platform_finance_entries" to authenticated;
grant INSERT on public."platform_finance_entries" to service_role;
grant UPDATE on public."platform_finance_entries" to authenticated;
grant UPDATE on public."platform_finance_entries" to service_role;
grant DELETE on public."platform_finance_entries" to authenticated;
grant DELETE on public."platform_finance_entries" to service_role;
grant TRUNCATE on public."platform_finance_entries" to authenticated;
grant TRUNCATE on public."platform_finance_entries" to service_role;
grant REFERENCES on public."platform_finance_entries" to authenticated;
grant REFERENCES on public."platform_finance_entries" to service_role;
grant TRIGGER on public."platform_finance_entries" to authenticated;
grant TRIGGER on public."platform_finance_entries" to service_role;

create table public."platform_storage_settings" (
 "id" smallint not null default 1,
 "screenshot_quota_bytes" bigint not null default 500000000,
 "updated_at" timestamp with time zone not null default now(),
 "updated_by" uuid
);
alter table public."platform_storage_settings" add constraint "platform_storage_settings_id_check" CHECK ((id = 1));
alter table public."platform_storage_settings" add constraint "platform_storage_settings_pkey" PRIMARY KEY (id);
alter table public."platform_storage_settings" add constraint "platform_storage_settings_screenshot_quota_bytes_check" CHECK (((screenshot_quota_bytes >= 1000000) AND (screenshot_quota_bytes <= '100000000000'::bigint)));
alter table public."platform_storage_settings" add constraint "platform_storage_settings_updated_by_fkey" FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public."platform_storage_settings" enable row level security;
grant SELECT on public."platform_storage_settings" to authenticated;
grant SELECT on public."platform_storage_settings" to service_role;
grant INSERT on public."platform_storage_settings" to authenticated;
grant INSERT on public."platform_storage_settings" to service_role;
grant UPDATE on public."platform_storage_settings" to authenticated;
grant UPDATE on public."platform_storage_settings" to service_role;
grant DELETE on public."platform_storage_settings" to authenticated;
grant DELETE on public."platform_storage_settings" to service_role;
grant TRUNCATE on public."platform_storage_settings" to authenticated;
grant TRUNCATE on public."platform_storage_settings" to service_role;
grant REFERENCES on public."platform_storage_settings" to authenticated;
grant REFERENCES on public."platform_storage_settings" to service_role;
grant TRIGGER on public."platform_storage_settings" to authenticated;
grant TRIGGER on public."platform_storage_settings" to service_role;

create table public."site_enquiries" (
 "id" uuid not null default gen_random_uuid(),
 "project_id" uuid not null,
 "version_id" uuid not null,
 "owner_user_id" uuid not null,
 "sender_name" text not null,
 "sender_email" text,
 "sender_phone" text,
 "message" text not null,
 "created_at" timestamp with time zone not null default now()
);
alter table public."site_enquiries" add constraint "site_enquiries_check" CHECK (((sender_email IS NOT NULL) OR (sender_phone IS NOT NULL)));
alter table public."site_enquiries" add constraint "site_enquiries_message_check" CHECK (((char_length(message) >= 1) AND (char_length(message) <= 4000)));
alter table public."site_enquiries" add constraint "site_enquiries_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."site_enquiries" add constraint "site_enquiries_pkey" PRIMARY KEY (id);
alter table public."site_enquiries" add constraint "site_enquiries_project_id_fkey" FOREIGN KEY (project_id) REFERENCES site_projects(id) ON DELETE CASCADE;
alter table public."site_enquiries" add constraint "site_enquiries_sender_email_check" CHECK (((sender_email IS NULL) OR (char_length(sender_email) <= 254)));
alter table public."site_enquiries" add constraint "site_enquiries_sender_name_check" CHECK (((char_length(sender_name) >= 1) AND (char_length(sender_name) <= 100)));
alter table public."site_enquiries" add constraint "site_enquiries_sender_phone_check" CHECK (((sender_phone IS NULL) OR (char_length(sender_phone) <= 30)));
alter table public."site_enquiries" add constraint "site_enquiries_version_id_fkey" FOREIGN KEY (version_id) REFERENCES site_versions(id);
alter table public."site_enquiries" enable row level security;
grant SELECT on public."site_enquiries" to authenticated;
grant SELECT on public."site_enquiries" to service_role;
grant INSERT on public."site_enquiries" to service_role;
grant UPDATE on public."site_enquiries" to service_role;
grant DELETE on public."site_enquiries" to service_role;
grant TRUNCATE on public."site_enquiries" to service_role;
grant REFERENCES on public."site_enquiries" to service_role;
grant TRIGGER on public."site_enquiries" to service_role;

create table public."site_form_submissions" (
 "id" uuid not null default gen_random_uuid(),
 "project_id" uuid not null,
 "site_version_id" uuid not null,
 "owner_user_id" uuid not null,
 "privacy_config_version_id" uuid not null,
 "form_id" text not null,
 "form_version" text not null,
 "form_title_snapshot" text not null,
 "answers_snapshot" jsonb not null,
 "summary_snapshot" jsonb not null,
 "consent_choices" jsonb not null default '{}'::jsonb,
 "submission_key" text not null,
 "status" text not null default 'unread'::text,
 "submitted_at" timestamp with time zone not null default now(),
 "expires_at" timestamp with time zone,
 "retention_anchor_pending" boolean not null default false
);
alter table public."site_form_submissions" add constraint "site_form_submissions_answers_snapshot_check" CHECK ((jsonb_typeof(answers_snapshot) = 'array'::text));
alter table public."site_form_submissions" add constraint "site_form_submissions_consent_choices_check" CHECK ((jsonb_typeof(consent_choices) = 'object'::text));
alter table public."site_form_submissions" add constraint "site_form_submissions_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."site_form_submissions" add constraint "site_form_submissions_pkey" PRIMARY KEY (id);
alter table public."site_form_submissions" add constraint "site_form_submissions_privacy_config_version_id_fkey" FOREIGN KEY (privacy_config_version_id) REFERENCES site_privacy_config_versions(id);
alter table public."site_form_submissions" add constraint "site_form_submissions_project_id_fkey" FOREIGN KEY (project_id) REFERENCES site_projects(id) ON DELETE CASCADE;
alter table public."site_form_submissions" add constraint "site_form_submissions_project_id_submission_key_key" UNIQUE (project_id, submission_key);
alter table public."site_form_submissions" add constraint "site_form_submissions_site_version_id_fkey" FOREIGN KEY (site_version_id) REFERENCES site_versions(id);
alter table public."site_form_submissions" add constraint "site_form_submissions_status_check" CHECK ((status = ANY (ARRAY['unread'::text, 'read'::text, 'archived'::text])));
alter table public."site_form_submissions" add constraint "site_form_submissions_submission_key_check" CHECK (((char_length(submission_key) >= 8) AND (char_length(submission_key) <= 80)));
alter table public."site_form_submissions" add constraint "site_form_submissions_summary_snapshot_check" CHECK ((jsonb_typeof(summary_snapshot) = 'object'::text));
alter table public."site_form_submissions" enable row level security;
grant SELECT on public."site_form_submissions" to authenticated;
grant update(status) on public.site_form_submissions to authenticated;

CREATE OR REPLACE FUNCTION private.is_active_account()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from auth.users u
    where u.id = (select auth.uid())
      and (u.banned_until is null or u.banned_until <= now())
      and coalesce(u.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
      and not exists (
        select 1
        from private.account_deletion_jobs job
        where job.user_id = u.id
      )
  );
$function$;
revoke all on function private.is_active_account() from public,anon,authenticated,service_role;
grant execute on function private.is_active_account() to authenticated;

CREATE OR REPLACE FUNCTION private.is_active_account_for_write()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    return false;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text, 0)
  );

  return coalesce((select private.is_active_account()), false);
end;
$function$;
revoke all on function private.is_active_account_for_write() from public,anon,authenticated,service_role;
grant execute on function private.is_active_account_for_write() to authenticated;

CREATE OR REPLACE FUNCTION private.is_platform_owner()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select (select private.is_active_account())
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.platform_role = 'owner'
    );
$function$;
revoke all on function private.is_platform_owner() from public,anon,authenticated,service_role;
grant execute on function private.is_platform_owner() to authenticated;

CREATE OR REPLACE FUNCTION private.is_platform_owner_aal2()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select (select private.is_platform_owner());
$function$;
revoke all on function private.is_platform_owner_aal2() from public,anon,authenticated,service_role;
grant execute on function private.is_platform_owner_aal2() to authenticated,service_role;

CREATE OR REPLACE FUNCTION private.require_site_customer_support_enabled()
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not exists (
    select 1 from private.site_customer_support_settings settings
     where settings.singleton is true and settings.enabled is true
  ) then
    raise exception 'support_feature_disabled' using errcode = '55000';
  end if;
end;
$function$;
revoke all on function private.require_site_customer_support_enabled() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.require_site_customer_support_owner()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform private.require_site_customer_support_enabled();
  if auth.uid() is null
     or not coalesce((select private.is_platform_owner_aal2()), false)
     or not coalesce((select private.is_active_account()), false) then
    raise exception 'Owner access required' using errcode = '42501';
  end if;
end;
$function$;
revoke all on function private.require_site_customer_support_owner() from public,anon,authenticated,service_role;
grant execute on function private.require_site_customer_support_owner() to authenticated;

CREATE OR REPLACE FUNCTION private.finance_v2_require_owner()
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid();
begin
 if actor is null or not coalesce(private.is_platform_owner(),false) or (auth.jwt()->>'aal') is distinct from 'aal2' then
  raise exception 'finance_v2_owner_mfa_required' using errcode='42501';
 end if;
 return actor;
end $function$;
revoke all on function private.finance_v2_require_owner() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.require_existing_platform_finance_recorder()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.recorded_by is null
     or not exists (
       select 1 from auth.users account where account.id = new.recorded_by
     ) then
    raise exception 'finance_recorder_not_found' using errcode = '23503';
  end if;
  return new;
end;
$function$;
revoke all on function private.require_existing_platform_finance_recorder() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.site_legal_public_access_allowed(p_project_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select p_project_id is not null and not exists(
 select 1 from private.site_legal_restrictions r where r.project_id=p_project_id and r.released_at is null);
$function$;
revoke all on function private.site_legal_public_access_allowed(p_project_id uuid) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.site_legal_version_access_allowed(p_project uuid, p_version uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select p_project is not null and p_version is not null and not exists(
 select 1 from private.site_legal_publication_holds h where h.version_id=p_version);
$function$;
revoke all on function private.site_legal_version_access_allowed(p_project uuid, p_version uuid) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.site_project_has_preview_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select exists(select 1 from public.site_projects p
 join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 left join public.site_billing_accounts b on b.project_id=p.id and b.owner_user_id=p.owner_user_id
 where p.id=p_project_id and private.site_legal_version_access_allowed(p.id,v.id) and private.site_legal_public_access_allowed(p.id) and p.status='published'
 and (private.commercial_test_has_access_pass(p.owner_user_id,p.id,v.package_id,statement_timestamp())
 or b.billing_status='legacy_review'
 or (b.billing_status='trialing' and b.trial_ends_at>statement_timestamp() and private.test_billing_has_trial_proof(p.id,p.owner_user_id,statement_timestamp()))
 or (b.billing_status='active' and b.cancelled_at is null and b.billing_period_end>statement_timestamp() and not private.commercial_test_full_refund_read_hold(p.owner_user_id,p.id,statement_timestamp()) and private.test_billing_has_verified_capture(p.id,p.owner_user_id,statement_timestamp())
 and (b.pricing_version is distinct from 'bmw-finance-v2-test' or private.finance_v2_refund_publication_gate(p.owner_user_id,p.id,v.package_id,statement_timestamp())))));
$function$;
revoke all on function private.site_project_has_preview_entitlement(p_project_id uuid) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.site_project_has_public_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not private.site_legal_public_access_allowed(p_project_id) then return false; end if;
 if not exists(select 1 from public.site_projects p join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 where p.id=p_project_id and private.site_legal_version_access_allowed(p.id,v.id) and p.status='published') then return false;end if;
 -- A pass-associated project must never inherit the unenforced legacy public bypass.
 if exists(select 1 from private.commercial_test_access_bindings b where b.project_id=p_project_id) then
   return private.site_project_has_preview_entitlement(p_project_id);
 end if;
 if exists(select 1 from public.site_projects p where p.id=p_project_id and private.commercial_test_full_refund_read_hold(p.owner_user_id,p.id,statement_timestamp())) then
   return private.site_project_has_preview_entitlement(p_project_id);
 end if;
 if not coalesce((select s.public_enforcement_enabled from private.site_billing_enforcement_settings s where s.singleton),false) then return true;end if;
 return private.site_project_has_preview_entitlement(p_project_id);
end;$function$;
revoke all on function public.site_project_has_public_entitlement(p_project_id uuid) from public,anon,authenticated,service_role;
grant execute on function public.site_project_has_public_entitlement(p_project_id uuid) to anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.enforce_site_submission_entitlement()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not exists (
    select 1
      from public.site_projects project
      join public.site_publications publication
        on publication.project_id = project.id
       and publication.is_published = true
     where project.id = new.project_id
       and project.status = 'published'
       and public.site_project_has_public_entitlement(project.id)
  ) then
    raise exception 'site_not_available' using errcode = 'P0002';
  end if;
  return new;
end;
$function$;
revoke all on function private.enforce_site_submission_entitlement() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.submit_site_enquiry_internal(p_slug text, p_sender_name text, p_sender_email text, p_sender_phone text, p_message text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_project_id uuid;
  v_owner_user_id uuid;
  v_version_id uuid;
  v_enquiry_id uuid;
  v_window timestamptz := date_trunc('minute', clock_timestamp());
  v_request_count integer;
  v_email text := nullif(lower(btrim(p_sender_email)), '');
  v_phone text := nullif(btrim(p_sender_phone), '');
  v_name text := btrim(coalesce(p_sender_name, ''));
  v_message text := btrim(coalesce(p_message, ''));
begin
  if p_slug is null or char_length(btrim(p_slug)) not between 3 and 80 then
    raise exception 'site_not_available' using errcode = '22023';
  end if;
  if char_length(v_name) not between 1 and 100 then
    raise exception 'site_enquiry_name_invalid' using errcode = '22023';
  end if;
  if char_length(v_message) not between 1 and 4000 then
    raise exception 'site_enquiry_message_invalid' using errcode = '22023';
  end if;
  if v_email is null and v_phone is null then
    raise exception 'site_enquiry_contact_required' using errcode = '22023';
  end if;
  if v_email is not null and (
    char_length(v_email) > 254
    or v_email !~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  ) then
    raise exception 'site_enquiry_email_invalid' using errcode = '22023';
  end if;
  if v_phone is not null and char_length(v_phone) not between 7 and 30 then
    raise exception 'site_enquiry_phone_invalid' using errcode = '22023';
  end if;

  select project.id, project.owner_user_id, publication.version_id
    into v_project_id, v_owner_user_id, v_version_id
    from public.site_projects as project
    join public.site_publications as publication
      on publication.project_id = project.id
     and publication.is_published = true
    join public.site_versions as version
      on version.id = publication.version_id
     and version.project_id = project.id
   where project.slug = lower(btrim(p_slug))
     and project.status = 'published'
   limit 1;

  if v_project_id is null then
    raise exception 'site_not_available' using errcode = 'P0002';
  end if;

  -- BioStudio is WhatsApp-only, even for direct legacy RPC calls.
  -- Use the authoritative published version, not browser-supplied template metadata.
  if exists (
    select 1 from public.site_versions version
    where version.id = v_version_id
      and version.project_id = v_project_id
      and version.document #>> '{metadata,templatePackageId}' = 'tpl_biostudio_v1'
  ) then
    raise exception 'site_enquiry_not_available' using errcode = '22023';
  end if;

  -- SkillBridge accepts legacy enquiries only while a mapped form is enabled in the published version.
  if exists (
    select 1 from public.site_versions version
    where version.id = v_version_id
      and version.document #>> '{metadata,templatePackageId}' = 'tpl_skillbridge_education_v1'
      and not exists (
        select 1 from jsonb_array_elements(case when jsonb_typeof(version.document->'sections')='array' then version.document->'sections' else '[]'::jsonb end) section
        where section->'enabled' is distinct from 'false'::jsonb
          and (section->>'type'='enquiry_form'
            or (section->>'type'='universal_form'
              and (section#>'{props,formConfig}' is null or section#>'{props,formConfig}'='null'::jsonb)
              and section#>>'{props,formId}' in ('contact.basic','inquiry.general')
              and section#>>'{props,formVersion}'='1'))
      )
  ) then
    raise exception 'site_enquiry_not_available' using errcode='22023';
  end if;

  delete from private.site_enquiry_rate_limits as limits
   where limits.window_started_at < v_window - interval '1 day';

  insert into private.site_enquiry_rate_limits as limits (
    project_id, window_started_at, request_count
  )
  values (v_project_id, v_window, 1)
  on conflict (project_id, window_started_at)
  do update set request_count = limits.request_count + 1
  where limits.request_count < 20
  returning limits.request_count into v_request_count;

  if v_request_count is null then
    raise exception 'site_enquiry_rate_limited' using errcode = 'P0001';
  end if;

  insert into public.site_enquiries (
    project_id, version_id, owner_user_id,
    sender_name, sender_email, sender_phone, message
  )
  values (
    v_project_id, v_version_id, v_owner_user_id,
    v_name, v_email, v_phone, v_message
  )
  returning id into v_enquiry_id;

  return v_enquiry_id;
end;
$function$;
revoke all on function private.submit_site_enquiry_internal(p_slug text, p_sender_name text, p_sender_email text, p_sender_phone text, p_message text) from public,anon,authenticated,service_role;
grant execute on function private.submit_site_enquiry_internal(p_slug text, p_sender_name text, p_sender_email text, p_sender_phone text, p_message text) to anon,authenticated;

CREATE OR REPLACE FUNCTION public.submit_site_enquiry(p_slug text, p_sender_name text, p_sender_email text, p_sender_phone text, p_message text)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select private.submit_site_enquiry_internal(
    p_slug, p_sender_name, p_sender_email, p_sender_phone, p_message
  )
$function$;
revoke all on function public.submit_site_enquiry(p_slug text, p_sender_name text, p_sender_email text, p_sender_phone text, p_message text) from public,anon,authenticated,service_role;
grant execute on function public.submit_site_enquiry(p_slug text, p_sender_name text, p_sender_email text, p_sender_phone text, p_message text) to anon,authenticated,service_role;
create policy "organizer_event_access_delete_owner" on public."organizer_event_access" for delete to authenticated using (( SELECT private.is_platform_owner_aal2() AS is_platform_owner_aal2));
create policy "organizer_event_access_insert_owner" on public."organizer_event_access" for insert to authenticated with check (( SELECT private.is_platform_owner_aal2() AS is_platform_owner_aal2));
create policy "organizer_event_access_select" on public."organizer_event_access" for select to authenticated using ((( SELECT private.is_platform_owner_aal2() AS is_platform_owner_aal2) OR (user_id = ( SELECT auth.uid() AS uid))));
create policy "organizer_event_access_update_owner" on public."organizer_event_access" for update to authenticated using (( SELECT private.is_platform_owner_aal2() AS is_platform_owner_aal2)) with check (( SELECT private.is_platform_owner_aal2() AS is_platform_owner_aal2));
create policy "platform_finance_entries_owner_delete" on public."platform_finance_entries" for delete to authenticated using (( SELECT private.is_platform_owner() AS is_platform_owner));
create policy "platform_finance_entries_owner_insert" on public."platform_finance_entries" for insert to authenticated with check ((( SELECT private.is_platform_owner() AS is_platform_owner) AND (recorded_by = ( SELECT auth.uid() AS uid))));
create policy "platform_finance_entries_owner_select" on public."platform_finance_entries" for select to authenticated using (( SELECT private.is_platform_owner() AS is_platform_owner));
create policy "platform_finance_entries_owner_update" on public."platform_finance_entries" for update to authenticated using (( SELECT private.is_platform_owner() AS is_platform_owner)) with check ((( SELECT private.is_platform_owner() AS is_platform_owner) AND (recorded_by = ( SELECT auth.uid() AS uid))));
CREATE TRIGGER platform_finance_entries_recorder_exists BEFORE INSERT OR UPDATE OF recorded_by ON public.platform_finance_entries FOR EACH ROW EXECUTE FUNCTION private.require_existing_platform_finance_recorder();
create policy "platform_storage_settings_owner_select" on public."platform_storage_settings" for select to authenticated using (( SELECT private.is_platform_owner() AS is_platform_owner));
create policy "platform_storage_settings_owner_update" on public."platform_storage_settings" for update to authenticated using (( SELECT private.is_platform_owner() AS is_platform_owner)) with check ((( SELECT private.is_platform_owner() AS is_platform_owner) AND (updated_by = ( SELECT auth.uid() AS uid))));
create policy "owners read their site enquiries" on public."site_enquiries" for select to authenticated using ((( SELECT private.is_active_account() AS is_active_account) AND (( SELECT auth.uid() AS uid) = owner_user_id)));
CREATE TRIGGER site_enquiries_entitlement_gate BEFORE INSERT ON public.site_enquiries FOR EACH ROW EXECUTE FUNCTION private.enforce_site_submission_entitlement();
create policy "owners read their structured form submissions" on public."site_form_submissions" for select to authenticated using ((( SELECT private.is_active_account() AS is_active_account) AND (owner_user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM site_projects project
  WHERE ((project.id = site_form_submissions.project_id) AND (project.owner_user_id = ( SELECT auth.uid() AS uid)))))));
create policy "owners update inbox status only" on public."site_form_submissions" for update to authenticated using (((owner_user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM site_projects project
  WHERE ((project.id = site_form_submissions.project_id) AND (project.owner_user_id = ( SELECT auth.uid() AS uid))))) AND COALESCE(( SELECT private.is_active_account_for_write() AS is_active_account_for_write), false))) with check (((owner_user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM site_projects project
  WHERE ((project.id = site_form_submissions.project_id) AND (project.owner_user_id = ( SELECT auth.uid() AS uid))))) AND COALESCE(( SELECT private.is_active_account_for_write() AS is_active_account_for_write), false)));
CREATE TRIGGER site_form_submissions_entitlement_gate BEFORE INSERT ON public.site_form_submissions FOR EACH ROW EXECUTE FUNCTION private.enforce_site_submission_entitlement();

-- Parent policies are installed after the exact guard functions are defined.
create policy "owners create their site projects" on public.site_projects for insert to authenticated with check((select private.is_active_account_for_write()) and (select auth.uid())=owner_user_id);
create policy "owners read their site projects" on public.site_projects for select to authenticated using((select private.is_active_account()) and (select auth.uid())=owner_user_id);
create policy "owners update their site projects" on public.site_projects for update to authenticated using((select private.is_active_account_for_write()) and (select auth.uid())=owner_user_id) with check((select private.is_active_account_for_write()) and (select auth.uid())=owner_user_id);
create policy "public reads published site projects" on public.site_projects for select to anon,authenticated using(exists(select 1 from public.site_publications publication where publication.project_id=site_projects.id and publication.is_published=true) and public.site_project_has_public_entitlement(id));
create policy "owners create site publications" on public.site_publications for insert to authenticated with check((select private.is_active_account_for_write()) and (select auth.uid())=owner_user_id);
create policy "owners read their site publications" on public.site_publications for select to authenticated using((select private.is_active_account()) and (select auth.uid())=owner_user_id);
create policy "owners update site publications" on public.site_publications for update to authenticated using((select private.is_active_account_for_write()) and (select auth.uid())=owner_user_id) with check((select private.is_active_account_for_write()) and (select auth.uid())=owner_user_id);
create policy "public reads published site publications" on public.site_publications for select to anon,authenticated using(is_published=true and public.site_project_has_public_entitlement(project_id));
create policy "owners create site versions" on public.site_versions for insert to authenticated with check((select private.is_active_account_for_write()) and (select auth.uid())=owner_user_id);
create policy "owners read immutable site versions" on public.site_versions for select to authenticated using((select private.is_active_account()) and (select auth.uid())=owner_user_id);
create policy "public reads only published site versions" on public.site_versions for select to anon,authenticated using(exists(select 1 from public.site_publications publication where publication.version_id=site_versions.id and publication.is_published=true and public.site_project_has_public_entitlement(publication.project_id)));

create function public.fixture_finance_owner() returns uuid language sql security definer set search_path='' as $$select private.finance_v2_require_owner()$$;
revoke all on function public.fixture_finance_owner() from public;
grant execute on function public.fixture_finance_owner() to authenticated;
insert into auth.users(id) values('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002'),('10000000-0000-4000-8000-000000000003');
insert into public.profiles values('10000000-0000-4000-8000-000000000001','owner'),('10000000-0000-4000-8000-000000000002','organizer'),('10000000-0000-4000-8000-000000000003','member');
insert into public.events values('20000000-0000-4000-8000-000000000003');
insert into public.organizer_event_access(user_id,event_id,granted_by) values('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001');
insert into public.platform_finance_entries(entry_type,category,amount_paise,recorded_by) values('income','subscription',100,'10000000-0000-4000-8000-000000000001');
insert into public.platform_storage_settings(updated_by) values('10000000-0000-4000-8000-000000000001');
insert into private.site_customer_support_settings(singleton,enabled) values(true,true);
insert into private.site_billing_enforcement_settings(singleton,public_enforcement_enabled) values(true,true);
insert into public.site_projects(id,owner_user_id,slug,status,name) values('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','fixture-learning','published','Fixture Learning'),('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','fixture-bio','published','Fixture Bio');
insert into public.site_package_releases(package_id,package_version,schema_version) values('tpl_skillbridge_education_v1','1.0.0',1),('tpl_biostudio_v1','1.0.0',1);
insert into public.site_versions(id,project_id,owner_user_id,package_id,document,version_number,package_version,schema_version) values('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','tpl_skillbridge_education_v1','{"metadata":{"templatePackageId":"tpl_skillbridge_education_v1"},"sections":[{"type":"enquiry_form","enabled":true}]}',1,'1.0.0',1),('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','tpl_biostudio_v1','{"metadata":{"templatePackageId":"tpl_biostudio_v1"},"sections":[]}',1,'1.0.0',1);
insert into public.site_publications(project_id,owner_user_id,version_id,is_published) values('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001',true),('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','30000000-0000-4000-8000-000000000002',true);
insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,billing_period_end,pricing_version) select id,owner_user_id,'active',now()+interval '1 day','bmw-finance-v2-test' from public.site_projects;
insert into private.fixture_payment_proofs select id,true,false,false,false,true from public.site_projects;
insert into public.site_privacy_config_versions values('30000000-0000-4000-8000-000000000003');
set local role anon;
do $$begin
 perform public.submit_site_enquiry('fixture-learning','Fixture A','visitor@example.test',null,'Synthetic eligible enquiry');
 begin perform public.submit_site_enquiry('fixture-bio','Fixture B','visitor@example.test',null,'BioStudio direct call');raise exception 'BioStudio accepted enquiry';exception when invalid_parameter_value then null;end;
 begin perform public.submit_site_enquiry('fixture-learning','Fixture A','visitor@example',null,'Invalid address');raise exception 'Invalid address accepted';exception when invalid_parameter_value then null;end;
 begin perform count(*) from public.site_enquiries;raise exception 'Anonymous inbox read';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin
 if (select count(*) from public.site_enquiries)<>1 or not exists(select 1 from public.site_enquiries where project_id='20000000-0000-4000-8000-000000000001' and owner_user_id='10000000-0000-4000-8000-000000000002' and version_id='30000000-0000-4000-8000-000000000001') then raise exception 'Submission binding mismatch';end if;
end$$;
do $states$ declare s text; before_count int; after_count int; begin
 foreach s in array array['expired','held','unpublished','no_capture','refund_hold','refund_gate','wrong_version_owner'] loop
  update public.site_billing_accounts set billing_period_end=case when s='expired' then now()-interval '1 day' else now()+interval '1 day' end where project_id='20000000-0000-4000-8000-000000000001';
  delete from private.site_legal_publication_holds;
  if s='held' then insert into private.site_legal_publication_holds(version_id,project_id,reason) values('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','acceptance_not_confirmed');end if;
  update public.site_publications set is_published=s<>'unpublished' where project_id='20000000-0000-4000-8000-000000000001';
  update private.fixture_payment_proofs set capture=s<>'no_capture',refund_hold=s='refund_hold',refund_gate=s<>'refund_gate' where project_id='20000000-0000-4000-8000-000000000001';
  update public.site_versions set owner_user_id=case when s='wrong_version_owner' then '10000000-0000-4000-8000-000000000003'::uuid else '10000000-0000-4000-8000-000000000002'::uuid end where id='30000000-0000-4000-8000-000000000001';
  select coalesce(sum(request_count),0) into before_count from private.site_enquiry_rate_limits;
  begin perform public.submit_site_enquiry('fixture-learning','Fixture A','visitor@example.test',null,'Denied state');raise exception 'Denied entitlement accepted: %',s;exception when sqlstate 'P0002' then null;end;
  begin
   insert into public.site_form_submissions(project_id,site_version_id,owner_user_id,privacy_config_version_id,form_id,form_version,form_title_snapshot,answers_snapshot,summary_snapshot,submission_key) values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000003','contact.basic','1','Fixture','[]','{}','denied-state');
   raise exception 'Structured insert accepted: %',s;
  exception when sqlstate 'P0002' then null;end;
  select coalesce(sum(request_count),0) into after_count from private.site_enquiry_rate_limits;
  if after_count<>before_count then raise exception 'Denied submission consumed rate budget';end if;
 end loop;
end $states$;
update public.site_versions set owner_user_id='10000000-0000-4000-8000-000000000002' where id='30000000-0000-4000-8000-000000000001';
-- Synthetic structured rows exercise actual insert entitlement trigger and RLS,
-- not the full structured-form privacy/validation RPC.
insert into public.site_form_submissions(project_id,site_version_id,owner_user_id,privacy_config_version_id,form_id,form_version,form_title_snapshot,answers_snapshot,summary_snapshot,submission_key) values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000003','contact.basic','1','Fixture A','[]','{}','fixture-A'),('20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','30000000-0000-4000-8000-000000000003','contact.basic','1','Foreign fixture','[]','{}','fixture-B');
set local role authenticated;
select set_config('fixture.actor','10000000-0000-4000-8000-000000000001',true);
select set_config('fixture.aal','aal1',true);
do $$begin
 perform private.require_site_customer_support_owner();
 begin perform public.fixture_finance_owner();raise exception 'Finance V2 accepted AAL1';exception when insufficient_privilege then null;end;
end$$;
reset role;
\ir perfection-09-security-candidate.sql
set local role authenticated;
do $$begin
 if not private.is_platform_owner_aal2() then raise exception 'Legacy helper changed';end if;
 update public.platform_finance_entries set note='Fixture legacy AAL1';
 if not found then raise exception 'Legacy finance update changed';end if;
 update public.platform_storage_settings set screenshot_quota_bytes=600000000,updated_by=auth.uid();
 if not found then raise exception 'Legacy storage update changed';end if;
 begin perform private.require_site_customer_support_owner();raise exception 'Support AAL1 accepted';exception when insufficient_privilege then null;end;
 begin perform public.fixture_finance_owner();raise exception 'Finance V2 AAL1 accepted';exception when insufficient_privilege then null;end;
end$$;
select set_config('fixture.aal','aal2',true);
do $$begin
 perform private.require_site_customer_support_owner();
 if public.fixture_finance_owner()<>auth.uid() then raise exception 'Finance owner identity mismatch';end if;
 begin insert into public.platform_finance_entries(entry_type,category,amount_paise,recorded_by) values('income','subscription',1,'10000000-0000-4000-8000-000000000002');raise exception 'Foreign recorder accepted';exception when insufficient_privilege then null;end;
end$$;
select set_config('fixture.actor','10000000-0000-4000-8000-000000000002',true);
do $$declare t text;begin
 foreach t in array array['organizer_event_access','platform_finance_entries','platform_storage_settings'] loop
  begin execute format('truncate public.%I',t);raise exception 'TRUNCATE accepted: %',t;exception when insufficient_privilege then null;end;
 end loop;
 if (select count(*) from public.organizer_event_access)<>1 then raise exception 'Organizer self access changed';end if;
 if exists(select 1 from public.platform_finance_entries) or exists(select 1 from public.platform_storage_settings) then raise exception 'Legacy nonowner read';end if;
 if (select count(*) from public.site_enquiries)<>1 or not exists(select 1 from public.site_enquiries where message='Synthetic eligible enquiry') then raise exception 'Enquiry ownership mismatch';end if;
 if (select count(*) from public.site_form_submissions)<>1 then raise exception 'Structured inbox ownership mismatch';end if;
 update public.site_form_submissions set status='read' where submission_key='fixture-A';
 if not found then raise exception 'Owner status update denied';end if;
 update public.site_form_submissions set status='archived' where submission_key='fixture-B';
 if found then raise exception 'Foreign status update accepted';end if;
 begin update public.site_form_submissions set summary_snapshot='{"forbidden":true}';raise exception 'Non-status column update accepted';exception when insufficient_privilege then null;end;
 begin perform private.require_site_customer_support_owner();raise exception 'Nonowner AAL2 support accepted';exception when insufficient_privilege then null;end;
end$$;
select set_config('fixture.actor','10000000-0000-4000-8000-000000000003',true);
do $$begin
 if exists(select 1 from public.site_enquiries) or (select count(*) from public.site_form_submissions)<>1 then raise exception 'Foreign inbox visibility mismatch';end if;
end$$;
reset role;
insert into private.account_deletion_jobs(user_id) values('10000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('fixture.actor','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if exists(select 1 from public.site_enquiries) or exists(select 1 from public.site_form_submissions) then raise exception 'Deletion-pending inbox visible';end if;
 update public.site_form_submissions set status='archived' where submission_key='fixture-A';
 if found then raise exception 'Deletion-pending update accepted';end if;
end$$;
reset role;
update auth.users set raw_app_meta_data='{"account_suspended":true}' where id='10000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('fixture.actor','10000000-0000-4000-8000-000000000001',true);
do $$begin
 if private.is_platform_owner() then raise exception 'Suspended owner accepted';end if;
 begin perform private.require_site_customer_support_owner();raise exception 'Suspended support owner accepted';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin
 if (select count(*) from public.site_enquiries)<>1 or (select count(*) from public.site_form_submissions)<>2 then raise exception 'Denied submissions changed stored rows';end if;
 if (select status from public.site_form_submissions where submission_key='fixture-A')<>'read' or (select status from public.site_form_submissions where submission_key='fixture-B')<>'unread' then raise exception 'Inbox mutation isolation mismatch';end if;
 if not has_column_privilege('authenticated','public.site_form_submissions','status','UPDATE') or has_column_privilege('authenticated','public.site_form_submissions','summary_snapshot','UPDATE') then raise exception 'Inbox column privilege changed';end if;
end$$;
\echo CATALOG_SCOPED_ROLE_AND_ENTITLEMENT_REPLAY_PASSED
\ir perfection-combined-structured-rpc.sql
\ir perfection-combined-trial-pass-proofs.sql
rollback;
