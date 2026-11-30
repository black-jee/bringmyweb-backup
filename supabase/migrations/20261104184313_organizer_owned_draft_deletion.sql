-- Permit an active organiser to permanently delete only their own unpublished drafts.
-- Do not alter the owner-only event publication review gate.
begin;

drop policy if exists events_delete_own_or_owner on public.events;

create policy events_delete_own_or_owner
on public.events
for delete
to authenticated
using (
  (select private.is_platform_owner())
  or (
    status = 'draft'
    and (select private.is_organizer_owner(organizer_id))
    and exists (
      select 1 from public.organizers o
      where o.id = events.organizer_id
        and o.owner_user_id = (select auth.uid())
        and o.status = 'approved'
    )
  )
);

commit;
