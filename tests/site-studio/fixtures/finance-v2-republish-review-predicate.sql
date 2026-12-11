-- Read-only fixture: exact new binding exception review predicate, with CTE tables.
-- This tests the review condition only, not entitlement grant, trigger, or full publication.
with cases(case_id,label,same_owner,same_site,review_required,observation,dispute,expected) as (values
 (1,'clean selected site',true,true,false,false,false,true),
 (2,'selected site review',true,true,true,false,false,false),
 (3,'selected site provider observation',true,true,false,true,false,false),
 (4,'selected site pending dispute',true,true,false,false,true,false),
 (5,'unrelated site review',true,false,true,false,false,true),
 (6,'unrelated site observation',true,false,false,true,false,true),
 (7,'unrelated site pending dispute',true,false,false,false,true,true),
 (8,'different account review',false,true,true,true,true,true),
 (9,'selected site multiple reasons',true,true,true,true,true,false),
 (10,'different site multiple reasons',true,false,true,true,true,true)
), inputs as (
 select cases.*,1 owner_id,2 project_id from cases
), fixture_orders as (
 select case_id,case_id id,case when same_owner then 1 else 9 end account_id,case when same_site then 2 else 8 end project_id from cases
), fixture_review as (select case_id,case_id order_id,review_required from cases),
fixture_observations as (select case_id,case_id order_id from cases where observation),
fixture_disputes as (select case_id,case_id order_id from cases where dispute),
results as (select c.case_id,c.label,c.expected,(not exists(select 1 from fixture_orders o
   where o.account_id=c.owner_id and o.project_id=c.project_id and o.case_id=c.case_id
   and (exists(select 1 from fixture_review r where r.order_id=o.id and r.case_id=c.case_id and r.review_required)
     or exists(select 1 from fixture_observations r where r.order_id=o.id and r.case_id=c.case_id)
     or exists(select 1 from fixture_disputes r where r.order_id=o.id and r.case_id=c.case_id)))) actual from inputs c)
select *,actual is not distinct from expected as passed from results order by case_id;
