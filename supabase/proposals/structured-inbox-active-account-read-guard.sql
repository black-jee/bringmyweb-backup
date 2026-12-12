-- Testing001 validation proposal. Align structured inbox read eligibility with legacy inbox.
alter policy "owners read their structured form submissions"
on public.site_form_submissions
using (
  (select private.is_active_account())
  and owner_user_id = (select auth.uid())
  and exists (
    select 1 from public.site_projects project
    where project.id = site_form_submissions.project_id
      and project.owner_user_id = (select auth.uid())
  )
);
