-- Read-only arithmetic fixture from installed finance_v2_fulfill definition d48246137d7e698a09928be758baf0a5.
-- Does not execute settlement, payment, publication or legacy conversion.
with fixtures(label,state,at_time,trial_end,prior_expiry,prior_coverage,duration_days,expected_start,expected_end) as (values
('active with 10 days remaining','active','2026-12-11 00:00Z'::timestamptz,null::timestamptz,'2026-12-21 00:00Z'::timestamptz,'2026-11-21 00:00Z'::timestamptz,30,'2026-12-21 00:00Z'::timestamptz,'2027-01-20 00:00Z'::timestamptz),
('expired paid site','renewal','2026-12-11 00:00Z',null,'2026-12-01 00:00Z','2026-11-01 00:00Z',30,'2026-12-11 00:00Z','2027-01-10 00:00Z'),
('active trial','trial','2026-12-11 00:00Z','2026-12-11 12:00Z',null,null,30,'2026-12-11 12:00Z','2027-01-10 12:00Z'),
('expired trial','trial','2026-12-11 00:00Z','2026-12-10 00:00Z',null,null,30,'2026-12-11 00:00Z','2027-01-10 00:00Z'),
('new website','new','2026-12-11 00:00Z',null,null,null,7,'2026-12-11 00:00Z','2026-12-18 00:00Z'),
('active exactly at boundary','active','2026-12-11 00:00Z',null,'2026-12-11 00:00Z','2026-11-11 00:00Z',30,'2026-12-11 00:00Z','2027-01-10 00:00Z'),
('annual extension','active','2026-12-11 00:00Z',null,'2026-12-21 00:00Z','2026-11-21 00:00Z',365,'2026-12-21 00:00Z','2027-12-21 00:00Z')
), starts as (select *,case when state='trial' then greatest(at_time,trial_end) when state='active' then greatest(at_time,prior_expiry) else at_time end as start_at from fixtures), results as (select *,start_at+make_interval(hours=>duration_days*24) as end_at from starts)
select label,start_at,end_at,start_at is not distinct from expected_start and end_at is not distinct from expected_end as passed from results;