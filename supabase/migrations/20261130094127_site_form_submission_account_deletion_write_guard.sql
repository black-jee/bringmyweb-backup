begin;

-- Keep the inbox status update owner-scoped and column-limited, while
-- serializing it with account deletion through the shared per-user barrier.
-- The existing authenticated column grant remains UPDATE(status) only.
drop policy if exists "owners update inbox status only"
  on public.site_form_submissions;

create policy "owners update inbox status only"
  on public.site_form_submissions
  for update
  to authenticated
  using (
    owner_user_id = (select auth.uid())
    and exists (
      select 1
        from public.site_projects project
       where project.id = site_form_submissions.project_id
         and project.owner_user_id = (select auth.uid())
    )
    and coalesce((select private.is_active_account_for_write()), false)
  )
  with check (
    owner_user_id = (select auth.uid())
    and exists (
      select 1
        from public.site_projects project
       where project.id = site_form_submissions.project_id
         and project.owner_user_id = (select auth.uid())
    )
    and coalesce((select private.is_active_account_for_write()), false)
  );

do $verify$
declare
  v_policy pg_catalog.pg_policies%rowtype;
begin
  select * into v_policy
    from pg_catalog.pg_policies
   where schemaname = 'public'
     and tablename = 'site_form_submissions'
     and policyname = 'owners update inbox status only';

  if not found
     or v_policy.cmd <> 'UPDATE'
     or not ('authenticated' = any(v_policy.roles))
     or position('is_active_account_for_write' in coalesce(v_policy.qual, '')) = 0
     or position('is_active_account_for_write' in coalesce(v_policy.with_check, '')) = 0
     or not has_function_privilege(
       'authenticated',
       'private.is_active_account_for_write()',
       'EXECUTE'
     ) then
    raise exception 'site_form_submission_account_write_barrier_missing';
  end if;
end;
$verify$;

commit;
