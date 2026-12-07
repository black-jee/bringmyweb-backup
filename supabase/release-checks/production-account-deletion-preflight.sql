-- Read-only production account-deletion release gate; no customer data returned.
WITH required(name) AS (VALUES
 ('prepare_account_deletion'), ('prepare_site_asset_deletion'),
 ('resume_account_deletion_storage'), ('mark_account_deletion_storage_cleanup_complete'),
 ('complete_account_deletion_storage'), ('is_account_active_for_user'),
 ('list_pending_account_deletion_recovery_jobs')
), actual AS (
 SELECT p.proname AS name, count(*) AS overloads,
 bool_and(NOT has_function_privilege('anon',p.oid,'EXECUTE')
 AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE')
 AND has_function_privilege('service_role',p.oid,'EXECUTE')) AS service_only
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' GROUP BY p.proname
)
SELECT required.name, coalesce(actual.overloads,0) AS overloads,
 coalesce(actual.service_only,false) AS service_only,
 CASE WHEN actual.overloads IS NULL THEN 'MISSING'
 WHEN actual.overloads<>1 THEN 'REVIEW_OVERLOADS'
 WHEN NOT actual.service_only THEN 'REVIEW_ACL'
 ELSE 'PRESENT' END AS status
FROM required LEFT JOIN actual USING(name) ORDER BY required.name;
