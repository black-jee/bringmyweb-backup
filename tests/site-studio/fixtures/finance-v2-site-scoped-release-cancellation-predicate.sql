-- Read-only cancellation eligibility and release gate contract.
with cases(label, enabled, reserved_count, expected) as (values
 ('closed and no reservation',false,0,true),
 ('open and no reservation',true,0,false),
 ('closed with reservation',false,1,false),
 ('open with reservation',true,1,false),
 ('missing release state',null::boolean,0,false)
), checks as (
 select label,expected,(coalesce(not enabled,false) and reserved_count=0) actual from cases
), cancellation_cases(label,status,provider_order,provider_payment,paid_at,checkout_verified_at,verification_status,replaced_by,has_evidence,expected) as (values
 ('unstarted','pending',null::text,null::text,null::timestamp,null::timestamp,'pending',null::text,false,true),
 ('provider order known','pending','order_fixture',null,null,null,'pending',null,false,false),
 ('provider payment known','pending',null,'pay_fixture',null,null,'pending',null,false,false),
 ('payment time known','pending',null,null,timestamp '2026-12-01',null,'pending',null,false,false),
 ('checkout verification present','pending',null,null,null,timestamp '2026-12-01','pending',null,false,false),
 ('verified status','pending',null,null,null,null,'verified',null,false,false),
 ('replacement present','pending',null,null,null,null,'pending','replacement',false,false),
 ('evidence exists','pending',null,null,null,null,'pending',null,true,false),
 ('created','created','order_fixture',null,null,null,'pending',null,false,false),
 ('provider request in flight','requesting',null,null,null,null,'pending',null,false,false),
 ('provider unknown','provider_unknown',null,null,null,null,'pending',null,false,false),
 ('already failed','failed',null,null,null,null,'pending',null,false,false)
), cancellation_checks as (
 select label,expected,coalesce(status='pending' and provider_order is null and provider_payment is null and paid_at is null and checkout_verified_at is null and verification_status='pending' and replaced_by is null and not has_evidence,false) actual from cancellation_cases
), all_checks as (
 select 'release' as scope,* from checks union all select 'cancellation',* from cancellation_checks
)
select scope,label,expected,actual,actual is not distinct from expected as passed from all_checks order by scope,label;
