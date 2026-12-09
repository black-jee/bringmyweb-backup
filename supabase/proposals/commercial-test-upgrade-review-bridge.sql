-- Uninstalled Testing001 candidate after the 33-module package.
-- Review-only service-role bridge. Do not expose customer-supplied payment facts.
-- The service role is trusted infrastructure, not cryptographic provider proof.
-- No activation RPC, order creation, settlement, refund or payout.
create table private.commercial_test_upgrade_review_bridge_release(
 singleton boolean primary key check(singleton),enabled boolean not null default false);
insert into private.commercial_test_upgrade_review_bridge_release values(true,false);
create table private.commercial_test_upgrade_review_jobs(
 id uuid primary key default gen_random_uuid(),
 reservation_id uuid not null references private.commercial_test_upgrade_captures(reservation_id),
 expected_payments jsonb not null check(jsonb_typeof(expected_payments)='array' and jsonb_array_length(expected_payments) between 2 and 33),
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null,
 check(isfinite(created_at) and expires_at=created_at+interval '2 minutes')
);
create index commercial_upgrade_review_jobs_reservation_idx on private.commercial_test_upgrade_review_jobs(reservation_id,created_at desc);
create table private.commercial_test_upgrade_review_archives(
 job_id uuid primary key references private.commercial_test_upgrade_review_jobs(id),
 clearance_id uuid not null unique references private.commercial_test_upgrade_clearances(id),
 reviewed_at timestamptz not null,
 recorded_at timestamptz not null default clock_timestamp(),
 facts jsonb not null check(jsonb_typeof(facts)='array'),
 trace jsonb not null check(jsonb_typeof(trace)='array' and jsonb_array_length(trace) between 1 and 500),
 evidence_digest text not null check(evidence_digest ~ '^[0-9a-f]{64}$'),
 check(isfinite(reviewed_at) and reviewed_at<=recorded_at)
);
alter table private.commercial_test_upgrade_review_bridge_release enable row level security;
alter table private.commercial_test_upgrade_review_jobs enable row level security;
alter table private.commercial_test_upgrade_review_archives enable row level security;
revoke all on private.commercial_test_upgrade_review_bridge_release,private.commercial_test_upgrade_review_jobs,private.commercial_test_upgrade_review_archives from public,anon,authenticated,service_role;
create trigger commercial_upgrade_review_job_immutable before update or delete on private.commercial_test_upgrade_review_jobs for each row execute function private.commercial_test_immutable_evidence();
create trigger commercial_upgrade_review_archive_immutable before update or delete on private.commercial_test_upgrade_review_archives for each row execute function private.commercial_test_immutable_evidence();

create function private.commercial_test_upgrade_review_expected(p_reservation uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare q jsonb;r private.commercial_test_upgrade_reservations%rowtype;cp private.commercial_test_upgrade_captures%rowtype; facts jsonb;n int;np int;no int;
begin
 q:=private.commercial_test_validate_upgrade_capture(p_reservation);
 select * into strict r from private.commercial_test_upgrade_reservations where id=p_reservation;
 select * into strict cp from private.commercial_test_upgrade_captures where reservation_id=r.id;
 if exists(select 1 from private.commercial_test_upgrade_activations a where a.reservation_id=r.id) then raise exception 'commercial_upgrade_already_activated';end if;
 if not exists(select 1 from auth.users u where u.id=r.account_id and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id))
 then raise exception 'account_unavailable' using errcode='42501';end if;
 select jsonb_agg(jsonb_build_object('provider_order_id',x.provider_order_id,'provider_payment_id',x.provider_payment_id,'captured_minor',x.amount_minor,'currency','INR') order by x.provider_payment_id),count(*)::int,count(distinct x.provider_payment_id)::int,count(distinct x.provider_order_id)::int into facts,n,np,no
 from (
  select s.provider_order_id,s.provider_payment_id,t.amount_minor from jsonb_array_elements(r.review->'credit_segments') a(x)
  join private.commercial_test_settlements s on s.order_id=(a.x->>'order_id')::uuid
  join private.commercial_test_order_terms t on t.order_id=s.order_id
  union all
  select po.provider_order_id,cp.provider_payment_id,cp.amount_minor from private.commercial_test_upgrade_provider_orders po where po.reservation_id=r.id
 ) x;
 if n not between 2 and 33 or n<>np or n<>no or n<>jsonb_array_length(r.review->'credit_segments')+1 then raise exception 'commercial_upgrade_review_expected_invalid';end if;
 return facts;
end $$;
revoke all on function private.commercial_test_upgrade_review_expected(uuid) from public,anon,authenticated,service_role;

create function public.commercial_test_prepare_upgrade_provider_review(p_reservation uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r private.commercial_test_upgrade_reservations%rowtype;j private.commercial_test_upgrade_review_jobs%rowtype;f jsonb;at_time timestamptz;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise insufficient_privilege;end if;
 if p_reservation is null or current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_upgrade_review_request_invalid';end if;
 select * into strict r from private.commercial_test_upgrade_reservations where id=p_reservation;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 perform 1 from private.commercial_test_upgrade_review_bridge_release where singleton and enabled for share;
 if not found then raise exception 'commercial_upgrade_review_bridge_disabled';end if;
 f:=private.commercial_test_upgrade_review_expected(r.id);
 if exists(select 1 from private.commercial_test_upgrade_review_jobs j1 where j1.reservation_id=r.id and j1.expires_at>clock_timestamp() and not exists(select 1 from private.commercial_test_upgrade_review_archives a where a.job_id=j1.id)) then raise exception 'commercial_upgrade_review_in_progress';end if;
 at_time:=clock_timestamp();
 insert into private.commercial_test_upgrade_review_jobs(reservation_id,expected_payments,created_at,expires_at) values(r.id,f,at_time,at_time+interval '2 minutes') returning * into j;
 return jsonb_build_object('job_id',j.id,'reservation_id',r.id,'expected_payments',f,'expires_at',j.expires_at,'settlement_authorized',false);
end $$;
revoke all on function public.commercial_test_prepare_upgrade_provider_review(uuid) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_prepare_upgrade_provider_review(uuid) to service_role;

-- Trace contains only sanitized request paths, successful response status and
-- SHA-256 of the normalized financial subset. It is an audit trail, not a
-- signature from Razorpay or an independently reconstructible raw archive.
create function public.commercial_test_record_upgrade_provider_review(p_job uuid,p_verified_at timestamptz,p_facts jsonb,p_trace jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare j private.commercial_test_upgrade_review_jobs%rowtype;r private.commercial_test_upgrade_reservations%rowtype;
 a private.commercial_test_upgrade_review_archives%rowtype;cid uuid;digest text;at_time timestamptz;expected jsonb;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise insufficient_privilege;end if;
 if p_job is null or p_verified_at is null or not isfinite(p_verified_at) or p_facts is null or jsonb_typeof(p_facts)<>'array' or jsonb_array_length(p_facts) not between 2 and 33
 or p_trace is null or jsonb_typeof(p_trace)<>'array' or jsonb_array_length(p_trace) not between 1 and 500 or octet_length(p_trace::text)>200000
 or current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_upgrade_review_record_invalid';end if;
 select * into strict j from private.commercial_test_upgrade_review_jobs where id=p_job;
 select * into strict r from private.commercial_test_upgrade_reservations where id=j.reservation_id;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 select * into a from private.commercial_test_upgrade_review_archives where job_id=j.id;
 if found then
  if (a.reviewed_at,a.facts,a.trace) is distinct from (p_verified_at,p_facts,p_trace) then raise exception 'commercial_upgrade_review_replay_conflict';end if;
  return jsonb_build_object('recorded',true,'duplicate',true,'job_id',j.id,'clearance_id',a.clearance_id,'settlement_authorized',false);
 end if;
 perform 1 from private.commercial_test_upgrade_review_bridge_release where singleton and enabled for share;
 if not found then raise exception 'commercial_upgrade_review_bridge_disabled';end if;
 at_time:=clock_timestamp();
 if at_time>j.expires_at or p_verified_at<j.created_at or p_verified_at>at_time or p_verified_at<at_time-interval '2 minutes' then raise exception 'commercial_upgrade_review_expired';end if;
 expected:=private.commercial_test_upgrade_review_expected(r.id);
 if expected is distinct from j.expected_payments then raise exception 'commercial_upgrade_review_expected_changed';end if;
 -- Only reviewed paths for expected payments/orders and bounded dispute scans.
 if exists(select 1 from jsonb_array_elements(p_trace) t(x) where jsonb_typeof(t.x)<>'object' or not (t.x ?& array['path','status','digest'])
  or (t.x - array['path','status','digest'])<>'{}'::jsonb
  or t.x->>'status' is distinct from '200' or coalesce(t.x->>'digest','') !~ '^[0-9a-f]{64}$'
  or not (coalesce(t.x->>'path','') ~ '^disputes\?count=100&skip=(0|[1-9]00)$'
   or exists(select 1 from jsonb_array_elements(expected) e(x) where t.x->>'path' in ('payments/'||(e.x->>'provider_payment_id'),'orders/'||(e.x->>'provider_order_id'),'orders/'||(e.x->>'provider_order_id')||'/payments')
    or (left(t.x->>'path',length('payments/'||(e.x->>'provider_payment_id')||'/refunds?count=100&skip='))='payments/'||(e.x->>'provider_payment_id')||'/refunds?count=100&skip=' and t.x->>'path' ~ 'skip=(0|[1-9]00)$'))))
 then raise exception 'commercial_upgrade_review_trace_invalid';end if;
 -- Trace coverage is a defense against accidentally omitting a review step,
 -- not a substitute for the trusted provider adapter's completeness checks.
 if (select count(*) from jsonb_array_elements(p_trace) t(x) where t.x->>'path'='disputes?count=100&skip=0')<>2
 or exists(select 1 from jsonb_array_elements(expected) e(x) where
  (select count(*) from jsonb_array_elements(p_trace) t(x) where t.x->>'path'='payments/'||(e.x->>'provider_payment_id'))<>5
  or (select count(*) from jsonb_array_elements(p_trace) t(x) where t.x->>'path'='orders/'||(e.x->>'provider_order_id'))<>1
  or (select count(*) from jsonb_array_elements(p_trace) t(x) where t.x->>'path'='orders/'||(e.x->>'provider_order_id')||'/payments')<>1
  or (select count(*) from jsonb_array_elements(p_trace) t(x) where t.x->>'path'='payments/'||(e.x->>'provider_payment_id')||'/refunds?count=100&skip=0')<>1)
 then raise exception 'commercial_upgrade_review_trace_incomplete';end if;
 digest:=encode(sha256(convert_to(jsonb_build_object('job_id',j.id,'reservation_id',r.id,'reviewed_at',p_verified_at,'facts',p_facts,'trace',p_trace)::text,'UTF8')),'hex');
 insert into private.commercial_test_upgrade_clearances(reservation_id,verified_at,facts,evidence_digest) values(r.id,p_verified_at,p_facts,digest) returning id into cid;
 perform private.commercial_test_require_upgrade_clearance(r.id,cid);
 insert into private.commercial_test_upgrade_review_archives(job_id,clearance_id,reviewed_at,facts,trace,evidence_digest) values(j.id,cid,p_verified_at,p_facts,p_trace,digest);
 return jsonb_build_object('recorded',true,'duplicate',false,'job_id',j.id,'clearance_id',cid,'settlement_authorized',false);
end $$;
revoke all on function public.commercial_test_record_upgrade_provider_review(uuid,timestamptz,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_record_upgrade_provider_review(uuid,timestamptz,jsonb,jsonb) to service_role;
