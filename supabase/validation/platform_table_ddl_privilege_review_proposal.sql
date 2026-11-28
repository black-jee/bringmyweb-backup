-- VALIDATION PROPOSAL ONLY.
-- Run only against a disposable local PostgreSQL/Supabase database.
-- The transaction rolls back the privilege changes after verifying the contract.
-- Do not apply this file to Testing001 or Production.
begin;

revoke truncate, trigger, references
  on table public.platform_finance_entries
  from authenticated;
revoke truncate, trigger, references
  on table public.platform_storage_settings
  from authenticated;
revoke truncate, trigger, references
  on table public.organizer_event_access
  from authenticated;

do $test$
declare
  v_table text;
  v_privilege text;
begin
  foreach v_table in array array[
    'platform_finance_entries',
    'platform_storage_settings',
    'organizer_event_access'
  ] loop
    foreach v_privilege in array array['TRUNCATE', 'TRIGGER', 'REFERENCES'] loop
      if has_table_privilege('authenticated', format('public.%I', v_table), v_privilege) then
        raise exception 'authenticated retains % on public.%', v_privilege, v_table;
      end if;
    end loop;

    foreach v_privilege in array array['SELECT', 'INSERT', 'UPDATE', 'DELETE'] loop
      if not has_table_privilege('authenticated', format('public.%I', v_table), v_privilege) then
        raise exception 'authenticated lost required % on public.%', v_privilege, v_table;
      end if;
    end loop;
  end loop;
end;
$test$;

rollback;
