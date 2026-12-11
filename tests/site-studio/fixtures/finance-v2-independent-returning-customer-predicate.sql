-- Read-only predicate fixture. No tables, rows, roles or payment settings changed.
-- Exact exception predicate from finance-v2-independent-returning-customer-checkout.sql,
-- with table references and prior-acquisition function substituted by fixture CTEs.
-- This checks the exception only, not complete checkout/fulfillment.
with cases(case_id, label, same_site, order_status, provider_known, verification_status, payment_known, paid, checkout_verified, replaced, evidence, owned, retired, prior_acquisition, expected) as (values
 (1,'different site, prior acquisition',false,'created',true,'pending',false,false,false,false,false,true,true,true,true),
 (2,'same site',true,'created',true,'pending',false,false,false,false,false,true,true,true,false),
 (3,'first purchase not settled',false,'created',true,'pending',false,false,false,false,false,true,true,false,false),
 (4,'provider unknown',false,'provider_unknown',false,'pending',false,false,false,false,false,true,true,true,false),
 (5,'unstarted order',false,'pending',false,'pending',false,false,false,false,false,true,true,true,false),
 (6,'requesting order',false,'requesting',false,'pending',false,false,false,false,false,true,true,true,false),
 (7,'provider id absent',false,'created',false,'pending',false,false,false,false,false,true,true,true,false),
 (8,'payment id present',false,'created',true,'pending',true,false,false,false,false,true,true,true,false),
 (9,'paid timestamp present',false,'created',true,'pending',false,true,false,false,false,true,true,true,false),
 (10,'checkout verified',false,'created',true,'pending',false,false,true,false,false,true,true,true,false),
 (11,'replacement exists',false,'created',true,'pending',false,false,false,true,false,true,true,true,false),
 (12,'capture event exists',false,'created',true,'pending',false,false,false,false,true,true,true,true,false),
 (13,'ownership mismatch',false,'created',true,'pending',false,false,false,false,false,false,true,true,false),
 (14,'legacy initiation still enabled',false,'created',true,'pending',false,false,false,false,false,true,false,true,false),
 (15,'verification not pending',false,'created',true,'verified',false,false,false,false,false,true,true,true,false)
), inputs as (
 select cases.*, '00000000-0000-4000-8000-000000000001'::uuid owner_id,
 '00000000-0000-4000-8000-000000000002'::uuid selected_project,
 (case when same_site then '00000000-0000-4000-8000-000000000002' else '00000000-0000-4000-8000-000000000003' end)::uuid legacy_project from cases
), fixture_orders as (
 select case_id,case_id as id,legacy_project as project_id,order_status as status,
 case when provider_known then 'order_fixture' end as provider_order_id,verification_status,
 case when payment_known then 'pay_fixture' end as provider_payment_id,
 case when paid then timestamp '2026-12-01' end as paid_at,
 case when checkout_verified then timestamp '2026-12-01' end as checkout_verified_at,
 case when replaced then '00000000-0000-4000-8000-000000000004'::uuid end as replaced_by
 from inputs
), fixture_events as (select case_id,case_id as order_id from inputs where evidence),
fixture_projects as (select case_id,legacy_project as id,owner_id as owner_user_id from inputs where owned),
fixture_release as (select case_id,true as singleton,retired as legacy_new_orders_retired from inputs),
results as (
 select c.case_id,c.label,c.expected,coalesce((
 o.project_id is not null and o.project_id<>c.selected_project and o.status='created'
   and o.provider_order_id is not null and o.verification_status='pending'
   and o.provider_payment_id is null and o.paid_at is null and o.checkout_verified_at is null and o.replaced_by is null
   and not exists(select 1 from fixture_events e where e.order_id=o.id and e.case_id=c.case_id)
   and exists(select 1 from fixture_projects s where s.id=o.project_id and s.owner_user_id=c.owner_id and s.case_id=c.case_id)
   and exists(select 1 from fixture_release r where r.singleton and r.legacy_new_orders_retired and r.case_id=c.case_id)
   and c.prior_acquisition
 ),false) as actual
 from inputs c join fixture_orders o on o.case_id=c.case_id
)
select case_id,label,expected,actual,actual is not distinct from expected as passed from results order by case_id;
