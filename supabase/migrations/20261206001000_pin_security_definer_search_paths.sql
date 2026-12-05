-- Production hardening: every privileged Site Studio RPC runs with a fixed,
-- trusted schema search path. This prevents search-path object shadowing while
-- preserving the existing function bodies and grants.
do $$
declare
  target record;
begin
  for target in
    select n.nspname as schema_name, p.proname, pg_get_function_identity_arguments(p.oid) as identity_arguments
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
  loop
    execute format(
      'alter function %I.%I(%s) set search_path = pg_catalog, public, private, auth, extensions',
      target.schema_name,
      target.proname,
      target.identity_arguments
    );
  end loop;
end;
$$;
