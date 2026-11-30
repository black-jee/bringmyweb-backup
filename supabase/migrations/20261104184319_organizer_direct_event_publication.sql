-- Allow an authenticated, active owner-organiser to publish only their own event.
-- Platform-owner review remains available for administrative decisions.
-- Participant and payment-evidence RLS policies are intentionally untouched.
begin;

-- Retire the legacy platform-owner-only trigger. The newer trigger below is
-- the single publication authorization boundary and enforces owner + approved
-- workspace checks while retaining the platform-owner path.
drop trigger if exists guard_event_publication on public.events;

create or replace function private.enforce_event_publication_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_organizer_status text;
begin
  if new.status = 'published'
     and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    if not (select private.is_platform_owner()) then
      if auth.uid() is null
         or not (select private.is_organizer_owner(new.organizer_id)) then
        raise exception 'Only the owning organiser or platform owner can publish this event'
          using errcode = '42501';
      end if;

      select o.status into v_organizer_status
      from public.organizers o
      where o.id = new.organizer_id
        and o.owner_user_id = (select auth.uid())
      for key share;

      if v_organizer_status is distinct from 'approved' then
        raise exception 'An approved organiser workspace is required to publish'
          using errcode = '42501';
      end if;

      insert into public.audit_logs (
        actor_user_id, organizer_id, action, target_type, target_id, metadata
      ) values (
        auth.uid(), new.organizer_id, 'event_published_by_organizer', 'event', new.id,
        jsonb_build_object('title', new.title, 'slug', new.slug)
      );
    end if;
  end if;

  if new.status = 'published'
     and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    new.published_at := now();
  end if;
  return new;
end;
$$;

revoke all on function private.enforce_event_publication_owner() from public, anon, authenticated;


-- The delegated-access guard also has a publication-review check. Keep its
-- transfer and delegated-status protections, but let the owning organiser's
-- publication transition reach enforce_event_publication_owner() above.
-- That function independently verifies ownership and approved workspace status.
create or replace function private.guard_delegated_event_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  if not (select private.is_platform_owner()) then
    if old.organizer_id is distinct from new.organizer_id then
      raise exception 'Only the platform owner can transfer an event between organisers'
        using errcode = '42501';
    end if;

    if old.status is distinct from new.status
       and not (select private.is_organizer_owner(old.organizer_id)) then
      raise exception 'Only the event organiser or platform owner can change event status'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$function$;

revoke all on function private.guard_delegated_event_update() from public, anon, authenticated;

commit;
