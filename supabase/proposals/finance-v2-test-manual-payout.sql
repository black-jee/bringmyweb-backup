-- Test-only manual payout rehearsal. Never transfers money or authorizes a real payment.
-- The approved destination must end in @test. Only SIM- references are accepted.
create table private.finance_v2_test_payout_approvals(
 order_id uuid not null references private.finance_v2_first_acquisitions(order_id),
 approval_revision integer not null check(approval_revision>0),
 cost_revision integer not null,
 affiliate_id uuid not null references private.bmw_affiliates(id),
 amount_minor bigint not null check(amount_minor>0),
 test_destination text not null check(test_destination ~ '^[a-z0-9._-]{2,80}@test$'),
 approved_by uuid not null,
 approved_at timestamptz not null default clock_timestamp(),
 primary key(order_id,approval_revision),
 foreign key(order_id,cost_revision) references private.finance_v2_commission_cost_reviews(order_id,revision)
);
create table private.finance_v2_test_payout_receipts(
 order_id uuid primary key,
 approval_revision integer not null,
 reference text not null unique check(reference ~ '^SIM-[A-Z0-9-]{8,80}$'),
 amount_minor bigint not null check(amount_minor>0),
 recorded_by uuid not null,
 recorded_at timestamptz not null default clock_timestamp(),
 foreign key(order_id,approval_revision) references private.finance_v2_test_payout_approvals(order_id,approval_revision)
);
create table private.finance_v2_test_payout_cancellations(
 order_id uuid not null,approval_revision integer not null,
 reason text not null check(length(reason) between 8 and 500),cancelled_by uuid not null,cancelled_at timestamptz not null default clock_timestamp(),
 primary key(order_id,approval_revision),foreign key(order_id,approval_revision) references private.finance_v2_test_payout_approvals(order_id,approval_revision)
);
alter table private.finance_v2_test_payout_cancellations enable row level security;
revoke all on private.finance_v2_test_payout_cancellations from public,anon,authenticated,service_role;
create trigger finance_v2_payout_cancel_immutable before update or delete on private.finance_v2_test_payout_cancellations for each row execute function private.finance_v2_refund_immutable();
alter table private.finance_v2_test_payout_approvals enable row level security;
alter table private.finance_v2_test_payout_receipts enable row level security;
revoke all on private.finance_v2_test_payout_approvals,private.finance_v2_test_payout_receipts from public,anon,authenticated,service_role;
create trigger finance_v2_payout_approval_immutable before update or delete on private.finance_v2_test_payout_approvals for each row execute function private.finance_v2_refund_immutable();
create trigger finance_v2_payout_receipt_immutable before update or delete on private.finance_v2_test_payout_receipts for each row execute function private.finance_v2_refund_immutable();

create function public.finance_v2_owner_approve_test_payout(p_order uuid,p_revision integer,p_expected_minor bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); a private.finance_v2_first_acquisitions%rowtype; c private.finance_v2_commission_cost_reviews%rowtype; d private.bmw_test_affiliate_destinations%rowtype; v private.finance_v2_test_payout_approvals%rowtype; next_revision integer;
begin
 select * into strict a from private.finance_v2_first_acquisitions where order_id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(a.account_id::text,0));
 if a.eligibility<>'referred' or not exists(select 1 from private.finance_v2_settlements where order_id=p_order) or private.finance_v2_account_payment_review(a.account_id) then raise exception 'finance_v2_payout_review_required' using errcode='55000';end if;
 select * into strict c from private.finance_v2_commission_cost_reviews where order_id=p_order order by revision desc limit 1;
 if c.revision is distinct from p_revision or c.commission_minor is distinct from p_expected_minor or c.commission_minor<=0 then raise exception 'finance_v2_payout_cost_changed' using errcode='40001';end if;
 perform 1 from private.bmw_affiliates b join auth.users u on u.id=b.owner_user_id where b.id=a.affiliate_id and b.status='active' and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id) for share of b;
 if not found then raise exception 'finance_v2_affiliate_unavailable' using errcode='55000';end if;
 select * into d from private.bmw_test_affiliate_destinations where affiliate_id=a.affiliate_id and status='approved' for share;
 if not found then raise exception 'finance_v2_test_destination_required' using errcode='55000';end if;
 if exists(select 1 from private.finance_v2_test_payout_receipts where order_id=p_order) then raise exception 'finance_v2_payout_already_recorded' using errcode='55000';end if;
 select * into v from private.finance_v2_test_payout_approvals where order_id=p_order order by approval_revision desc limit 1;
 next_revision:=coalesce(v.approval_revision,0)+1;
 if found and not exists(select 1 from private.finance_v2_test_payout_cancellations where order_id=p_order and approval_revision=v.approval_revision) then
  if (v.cost_revision,v.amount_minor,v.test_destination) is distinct from (c.revision,c.commission_minor,d.vpa) then raise exception 'finance_v2_payout_approval_conflict' using errcode='23505';end if;
 else
  insert into private.finance_v2_test_payout_approvals(order_id,approval_revision,cost_revision,affiliate_id,amount_minor,test_destination,approved_by) values(p_order,next_revision,c.revision,a.affiliate_id,c.commission_minor,d.vpa,actor) returning * into v;
 end if;
 return jsonb_build_object('order_id',v.order_id,'amount_minor',v.amount_minor,'cost_revision',v.cost_revision,'approval_revision',v.approval_revision,'simulation',true,'payable',false);
end $$;
revoke all on function public.finance_v2_owner_approve_test_payout(uuid,integer,bigint) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_approve_test_payout(uuid,integer,bigint) to authenticated;

create function public.finance_v2_owner_record_test_payout(p_order uuid,p_expected_minor bigint,p_reference text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); a private.finance_v2_first_acquisitions%rowtype; v private.finance_v2_test_payout_approvals%rowtype; r private.finance_v2_test_payout_receipts%rowtype;
begin
 if p_reference is null or p_reference !~ '^SIM-[A-Z0-9-]{8,80}$' then raise exception 'finance_v2_simulation_reference_required' using errcode='22023';end if;
 select * into strict a from private.finance_v2_first_acquisitions where order_id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(a.account_id::text,0));
 select * into strict v from private.finance_v2_test_payout_approvals where order_id=p_order order by approval_revision desc limit 1;
 if v.amount_minor is distinct from p_expected_minor then raise exception 'finance_v2_payout_amount_mismatch' using errcode='23514';end if;
 select * into r from private.finance_v2_test_payout_receipts where order_id=p_order;
 if found then
  if (r.reference,r.amount_minor) is distinct from (p_reference,p_expected_minor) then raise exception 'finance_v2_payout_receipt_conflict' using errcode='23505';end if;
  return jsonb_build_object('order_id',p_order,'amount_minor',r.amount_minor,'duplicate',true,'simulation',true,'payable',false);
 end if;
 if exists(select 1 from private.finance_v2_test_payout_cancellations where order_id=p_order and approval_revision=v.approval_revision) then raise exception 'finance_v2_payout_cancelled' using errcode='55000';end if;
 if private.finance_v2_account_payment_review(a.account_id) or v.cost_revision is distinct from (select max(revision) from private.finance_v2_commission_cost_reviews where order_id=p_order) then raise exception 'finance_v2_payout_review_required' using errcode='55000';end if;
 perform 1 from private.bmw_affiliates b join auth.users u on u.id=b.owner_user_id where b.id=v.affiliate_id and b.status='active' and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id) for share of b;
 if not found then raise exception 'finance_v2_affiliate_unavailable' using errcode='55000';end if;
 perform 1 from private.bmw_test_affiliate_destinations where affiliate_id=v.affiliate_id and status='approved' and vpa=v.test_destination for share;
 if not found then raise exception 'finance_v2_test_destination_changed' using errcode='55000';end if;
 if exists(select 1 from private.bmw_test_affiliate_payouts where reference=p_reference) or exists(select 1 from private.bmw_affiliate_payouts where bank_reference=p_reference) then raise exception 'finance_v2_legacy_reference_collision' using errcode='23505';end if;
 insert into private.finance_v2_test_payout_receipts(order_id,approval_revision,reference,amount_minor,recorded_by) values(p_order,v.approval_revision,p_reference,p_expected_minor,actor) returning * into r;
 return jsonb_build_object('order_id',p_order,'amount_minor',r.amount_minor,'duplicate',false,'simulation',true,'payable',false);
end $$;
revoke all on function public.finance_v2_owner_record_test_payout(uuid,bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_record_test_payout(uuid,bigint,text) to authenticated;

create function public.finance_v2_owner_cancel_test_payout(p_order uuid,p_approval_revision integer,p_reason text) returns boolean
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); a private.finance_v2_first_acquisitions%rowtype; v private.finance_v2_test_payout_approvals%rowtype; old_reason text;
begin
 if p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'finance_v2_cancel_reason_required' using errcode='22023';end if;
 select * into strict a from private.finance_v2_first_acquisitions where order_id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(a.account_id::text,0));
 select * into strict v from private.finance_v2_test_payout_approvals where order_id=p_order order by approval_revision desc limit 1;
 if v.approval_revision is distinct from p_approval_revision then raise exception 'finance_v2_stale_approval' using errcode='40001';end if;
 if exists(select 1 from private.finance_v2_test_payout_receipts where order_id=p_order) then raise exception 'finance_v2_payout_already_recorded' using errcode='55000';end if;
 select reason into old_reason from private.finance_v2_test_payout_cancellations where order_id=p_order and approval_revision=p_approval_revision;
 if found then
  if old_reason is distinct from btrim(p_reason) then raise exception 'finance_v2_cancel_conflict' using errcode='23505';end if;
 else
  insert into private.finance_v2_test_payout_cancellations(order_id,approval_revision,reason,cancelled_by) values(p_order,p_approval_revision,btrim(p_reason),actor);
 end if;
 return true;
end $$;
revoke all on function public.finance_v2_owner_cancel_test_payout(uuid,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_cancel_test_payout(uuid,integer,text) to authenticated;

-- Cost revisions and payout actions acquire the same account lock.
create function private.finance_v2_guard_approved_cost() returns trigger
language plpgsql set search_path='' as $$
begin
 if exists(select 1 from private.finance_v2_test_payout_receipts where order_id=new.order_id) or exists(
 select 1 from private.finance_v2_test_payout_approvals a where a.order_id=new.order_id and not exists(
 select 1 from private.finance_v2_test_payout_cancellations c where c.order_id=a.order_id and c.approval_revision=a.approval_revision)) then raise exception 'finance_v2_payout_cost_locked' using errcode='55000';end if;
 return new;
end $$;
revoke all on function private.finance_v2_guard_approved_cost() from public,anon,authenticated,service_role;
create trigger finance_v2_guard_approved_cost before insert on private.finance_v2_commission_cost_reviews for each row execute function private.finance_v2_guard_approved_cost();
