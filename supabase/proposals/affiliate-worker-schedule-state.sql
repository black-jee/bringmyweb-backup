-- Closed schedule state. No scheduler or hosted activation is installed.
begin;
create table private.bmw_affiliate_worker_schedule_state (
 singleton boolean primary key default true check(singleton),
 lease_id uuid,lease_until timestamptz,
 accrual_paid_at timestamptz,accrual_order_id uuid,payment_after text,
 last_success_at timestamptz,last_failure_at timestamptz,
 check((lease_id is null)=(lease_until is null)),
 check((accrual_paid_at is null)=(accrual_order_id is null)),
 check(payment_after is null or payment_after ~ '^pay_[A-Za-z0-9_-]{1,120}$')
);
insert into private.bmw_affiliate_worker_schedule_state(singleton) values(true);
alter table private.bmw_affiliate_worker_schedule_state enable row level security;
revoke all on private.bmw_affiliate_worker_schedule_state from public,anon,authenticated,service_role;
create function private.bmw_affiliate_worker_claim_tick()
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare r private.bmw_affiliate_worker_schedule_state%rowtype;
begin
 perform 1 from private.bmw_affiliate_program_settings where singleton and enabled and accrual_enabled for share;
 if not found then return null;end if;
 update private.bmw_affiliate_worker_schedule_state set lease_id=gen_random_uuid(),lease_until=clock_timestamp()+interval '120 seconds'
 where singleton and (lease_id is null or lease_until<=clock_timestamp()) returning * into r;
 if not found then return null;end if;
 return jsonb_build_object('lease',r.lease_id,'accrual',case when r.accrual_order_id is null then null else jsonb_build_object('paidAt',r.accrual_paid_at,'orderId',r.accrual_order_id) end,'payment',r.payment_after);
end $fn$;
create function private.bmw_affiliate_worker_finish_tick(p_lease uuid,p_paid_at timestamptz,p_order_id uuid,p_payment_after text,p_success boolean)
returns boolean language plpgsql security definer set search_path='' as $fn$
begin
 if p_lease is null or p_success is null or ((p_paid_at is null)<>(p_order_id is null)) or (p_payment_after is not null and p_payment_after !~ '^pay_[A-Za-z0-9_-]{1,120}$') then raise exception 'affiliate_worker_tick_invalid' using errcode='22023';end if;
 update private.bmw_affiliate_worker_schedule_state set
 accrual_paid_at=case when p_success then p_paid_at else accrual_paid_at end,
 accrual_order_id=case when p_success then p_order_id else accrual_order_id end,
 payment_after=case when p_success then p_payment_after else payment_after end,
 last_success_at=case when p_success then clock_timestamp() else last_success_at end,
 last_failure_at=case when not p_success then clock_timestamp() else last_failure_at end,
 lease_id=null,lease_until=null
 where singleton and lease_id=p_lease and lease_until>clock_timestamp();
 return found;
end $fn$;
revoke all on function private.bmw_affiliate_worker_claim_tick(),private.bmw_affiliate_worker_finish_tick(uuid,timestamptz,uuid,text,boolean) from public,anon,authenticated,service_role;
commit;
