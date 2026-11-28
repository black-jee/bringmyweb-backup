-- Reference copy of Template on Demand consultation workflow DDL.
-- Applied to Testing001 Preview only as migration 20261126201544.
-- Canonical migration: supabase/migrations/20261126201544_template_on_demand_consultation.sql
-- Do not re-apply this reference file to another project without separate approval.

alter table public.consultation_requests
  add column if not exists contact_preference text not null default 'email',
  add column if not exists request_kind text not null default 'general',
  add column if not exists preferred_days text[] not null default '{}',
  add column if not exists preferred_time_windows text[] not null default '{}',
  add column if not exists timezone text not null default 'Asia/Kolkata',
  add column if not exists consultation_duration_minutes integer not null default 30,
  add column if not exists confirmed_call_at timestamptz;

alter table public.consultation_requests
  drop constraint if exists consultation_requests_project_type_check;
alter table public.consultation_requests
  add constraint consultation_requests_project_type_check
  check (project_type in ('business-website','landing-page','web-app','dashboard','event-platform','other','custom-template','portfolio','online-store','restaurant'));

alter table public.consultation_requests
  drop constraint if exists consultation_requests_contact_preference_check;
alter table public.consultation_requests
  add constraint consultation_requests_contact_preference_check
  check (contact_preference in ('email','phone','whatsapp'));

alter table public.consultation_requests
  drop constraint if exists consultation_requests_request_kind_check;
alter table public.consultation_requests
  add constraint consultation_requests_request_kind_check
  check (request_kind in ('general','template-on-demand'));

alter table public.consultation_requests
  drop constraint if exists consultation_requests_consultation_duration_minutes_check;
alter table public.consultation_requests
  add constraint consultation_requests_consultation_duration_minutes_check
  check (consultation_duration_minutes = 30);

alter table public.consultation_requests
  drop constraint if exists consultation_requests_status_check;
alter table public.consultation_requests
  add constraint consultation_requests_status_check
  check (status in ('new','contacted','qualified','quoted','scheduled','completed','template_in_progress','published','closed'));

alter table public.consultation_requests
  drop constraint if exists consultation_requests_preferred_days_check;
alter table public.consultation_requests
  add constraint consultation_requests_preferred_days_check
  check (preferred_days <@ array['monday','tuesday','wednesday','thursday','friday','saturday','sunday','any-day']::text[]);

alter table public.consultation_requests
  drop constraint if exists consultation_requests_preferred_time_windows_check;
alter table public.consultation_requests
  add constraint consultation_requests_preferred_time_windows_check
  check (preferred_time_windows <@ array['morning','afternoon','evening','all-time']::text[]);

alter table public.consultation_requests
  drop constraint if exists consultation_requests_scheduled_requires_time;
alter table public.consultation_requests
  add constraint consultation_requests_scheduled_requires_time
  check (status <> 'scheduled' or confirmed_call_at is not null);

-- Preserve the existing owner-only SELECT/UPDATE RLS policy. The owner inbox
-- may update only progress and the manually confirmed call time.
revoke update (status) on public.consultation_requests from authenticated;
revoke update (confirmed_call_at) on public.consultation_requests from authenticated;
grant update (status, confirmed_call_at) on public.consultation_requests to authenticated;

alter table public.consultation_requests
  drop constraint if exists consultation_requests_template_availability_exclusive;
alter table public.consultation_requests
  add constraint consultation_requests_template_availability_exclusive
  check (
    (not ('any-day' = any(preferred_days)) or cardinality(preferred_days) = 1)
    and (not ('all-time' = any(preferred_time_windows)) or cardinality(preferred_time_windows) = 1)
    and (
      request_kind <> 'template-on-demand'
      or (cardinality(preferred_days) > 0 and cardinality(preferred_time_windows) > 0)
    )
  );

alter table public.consultation_requests
  drop constraint if exists consultation_requests_timezone_check;
alter table public.consultation_requests
  add constraint consultation_requests_timezone_check
  check (char_length(timezone) between 1 and 80);
