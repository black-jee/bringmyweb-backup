begin;

alter table public.organizers
  add column plan_key text not null default 'free',
  add column storage_quota_bytes bigint not null default 40000000,
  add column max_screenshot_bytes bigint not null default 1000000,
  add column max_screenshots integer not null default 40,
  add column max_forms integer not null default 1,
  add column max_responses_per_form integer not null default 100,
  add column plan_activated_at timestamptz;

alter table public.organizers
  add constraint organizers_plan_key_check
    check (plan_key in ('free', 'starter', 'business')),
  add constraint organizers_plan_limits_positive
    check (
      storage_quota_bytes > 0
      and max_screenshot_bytes > 0
      and max_screenshots > 0
      and max_forms > 0
      and max_responses_per_form > 0
    );

create or replace function private.enforce_free_organizer_pilot_limit()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  free_count integer;
begin
  if new.plan_key = 'free' then
    if tg_op = 'INSERT' then
      select count(*) into free_count
      from public.organizers
      where plan_key = 'free';
    elsif old.plan_key is distinct from 'free' then
      select count(*) into free_count
      from public.organizers
      where plan_key = 'free' and id <> new.id;
    else
      free_count := 0;
    end if;

    if free_count >= 10 then
      raise exception 'The ten free pilot organiser slots are full. Request a paid plan or contact Company-001.';
    end if;
  end if;
  return new;
end;
$function$;

create or replace function private.guard_organizer_plan_fields()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if (
    new.plan_key is distinct from old.plan_key
    or new.storage_quota_bytes is distinct from old.storage_quota_bytes
    or new.max_screenshot_bytes is distinct from old.max_screenshot_bytes
    or new.max_screenshots is distinct from old.max_screenshots
    or new.max_forms is distinct from old.max_forms
    or new.max_responses_per_form is distinct from old.max_responses_per_form
    or new.plan_activated_at is distinct from old.plan_activated_at
  ) and not private.is_platform_owner() then
    raise exception 'Only the platform owner can change organiser plan limits.';
  end if;
  return new;
end;
$function$;

revoke all on function private.enforce_free_organizer_pilot_limit() from public, anon, authenticated;
revoke all on function private.guard_organizer_plan_fields() from public, anon, authenticated;

create trigger organizers_enforce_free_pilot_limit
before insert or update of plan_key on public.organizers
for each row execute function private.enforce_free_organizer_pilot_limit();

create trigger organizers_guard_plan_fields
before update on public.organizers
for each row execute function private.guard_organizer_plan_fields();

commit;
