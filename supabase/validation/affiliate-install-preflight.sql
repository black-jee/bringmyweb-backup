-- Read-only affiliate installation preflight. Returns blockers, never modifies data.
-- A zero-row result is necessary, not sufficient, for financial installation.
with required_relations(name) as (values
 ('private.site_publishing_orders'),
 ('private.site_publishing_payment_evidence'),
 ('private.site_live_payment_upgrade_orders'),
 ('private.site_live_payment_upgrade_webhook_events'),
 ('private.site_live_payment_refund_reviews'),
 ('private.account_deletion_jobs')
), required_columns(relation_name,column_name) as (values
 ('site_publishing_orders','payment_mode'),
 ('site_publishing_payment_evidence','payment_mode')
), required_routines(name) as (values
 ('private.is_active_account()'),
 ('private.is_active_account_for_write()'),
 ('private.is_platform_owner_aal2()')
)
select 'missing_relation' as blocker,name as dependency from required_relations where to_regclass(name) is null
union all
select 'missing_column','private.'||r.relation_name||'.'||r.column_name from required_columns r
where not exists(select 1 from information_schema.columns c where c.table_schema='private' and c.table_name=r.relation_name and c.column_name=r.column_name)
union all
select 'missing_routine',name from required_routines where to_regprocedure(name) is null
order by blocker,dependency;
