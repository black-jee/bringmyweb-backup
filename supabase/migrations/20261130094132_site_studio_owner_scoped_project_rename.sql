begin;

-- Authenticated owners intentionally have SELECT-only table privileges on
-- site_projects. Route the one supported metadata edit through a narrow,
-- owner-checked RPC instead of granting broad direct UPDATE access.
create or replace function public.rename_site_project(
  p_project_id uuid,
  p_name text
)
returns table(project_id uuid, name text)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
  v_project_id uuid;
  v_name text;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;

  -- This shared helper also serializes the operation against account deletion.
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'site_account_inactive' using errcode = '42501';
  end if;

  if p_project_id is null then
    raise exception 'site_project_required' using errcode = '22023';
  end if;

  if p_name is null or char_length(btrim(p_name)) not between 1 and 80 then
    raise exception 'site_name_invalid' using errcode = '22023';
  end if;

  update public.site_projects project
     set name = btrim(p_name),
         updated_at = statement_timestamp()
   where project.id = p_project_id
     and project.owner_user_id = v_owner
  returning project.id, project.name
       into v_project_id, v_name;

  if v_project_id is null then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  return query select v_project_id, v_name;
end;
$function$;

revoke all on function public.rename_site_project(uuid, text)
  from public, anon, authenticated;
grant execute on function public.rename_site_project(uuid, text)
  to authenticated;

do $verify$
begin
  if not has_function_privilege(
       'authenticated',
       'public.rename_site_project(uuid,text)',
       'EXECUTE'
     )
     or has_function_privilege(
       'anon',
       'public.rename_site_project(uuid,text)',
       'EXECUTE'
     )
     or exists (
       select 1
         from pg_proc function_row
         cross join lateral aclexplode(
           coalesce(function_row.proacl, acldefault('f', function_row.proowner))
         ) privilege
        where function_row.oid = 'public.rename_site_project(uuid,text)'::regprocedure
          and privilege.grantee = 0
          and privilege.privilege_type = 'EXECUTE'
     ) then
    raise exception 'site_project_rename_rpc_privileges_invalid';
  end if;

  if has_table_privilege('authenticated', 'public.site_projects', 'UPDATE') then
    raise exception 'site_projects_direct_update_must_remain_revoked';
  end if;
end;
$verify$;

commit;
