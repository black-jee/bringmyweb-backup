-- PROPOSAL TESTS — run only on a disposable local Supabase stack after
-- applying the Site Studio foundation and site_studio_account_trial_claim_proposal.sql.
-- Never run this file against Testing001 or Production as a shortcut.
begin;
select no_plan();

select has_table('private', 'site_account_trial_claims', 'private owner trial claim ledger exists');
select ok(
  (select relrowsecurity from pg_class where oid = 'private.site_account_trial_claims'::regclass),
  'owner trial claim ledger has RLS enabled'
);
select ok(
  exists (
    select 1
      from pg_constraint c
      join pg_attribute a
        on a.attrelid = c.conrelid
       and a.attnum = any(c.conkey)
     where c.conrelid = 'private.site_account_trial_claims'::regclass
       and c.contype = 'p'
       and a.attname = 'owner_user_id'
  ),
  'owner_user_id is the unique primary key serialization point'
);
select ok(
  exists (
    select 1 from pg_constraint
     where conrelid = 'private.site_account_trial_claims'::regclass
       and conname = 'site_account_trial_claims_window_check'
  ),
  'immutable trial-window constraint exists (exact 24-hour expression is source-tested)'
);

select has_function('private', 'claim_site_account_trial', array['uuid']);
select ok(
  (select prosecdef
       and coalesce(proconfig, array[]::text[]) @> array['search_path=""']
     from pg_proc
    where oid = 'private.claim_site_account_trial(uuid)'::regprocedure),
  'claim routine is SECURITY DEFINER with an empty search_path'
);

select ok(not has_table_privilege('anon', 'private.site_account_trial_claims', 'SELECT'), 'anon cannot read claim ledger');
select ok(not has_table_privilege('authenticated', 'private.site_account_trial_claims', 'SELECT'), 'authenticated cannot read claim ledger');
select ok(not has_table_privilege('service_role', 'private.site_account_trial_claims', 'SELECT'), 'service role has no direct claim-ledger access');
select ok(not has_function_privilege('anon', 'private.claim_site_account_trial(uuid)', 'EXECUTE'), 'anon cannot execute claim routine directly');
select ok(not has_function_privilege('authenticated', 'private.claim_site_account_trial(uuid)', 'EXECUTE'), 'authenticated cannot execute claim routine directly');
select ok(not has_function_privilege('service_role', 'private.claim_site_account_trial(uuid)', 'EXECUTE'), 'service role cannot execute claim routine directly');

select * from finish();
rollback;
