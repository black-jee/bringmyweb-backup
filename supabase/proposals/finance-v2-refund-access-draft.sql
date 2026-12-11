-- Phase 3A: refund-adjusted entitlement evidence, Testing001 draft only.
-- Do not install or expose until ALL publication/read/renewal paths are integrated.
-- Original settlement dates, publication, billing and captured payments are immutable here.
begin;
create table private.finance_v2_refund_access_adjustments(
 order_id uuid not null references private.finance_v2_orders(id),
 revision integer not null check(revision>0),
 refunded_minor bigint not null check(refunded_minor>0),
 original_start timestamptz not null,
 original_end timestamptz not null,
 retained_end timestamptz not null,
 reason text not null check(char_length(reason) between 8 and 1000),
 reviewed_by uuid not null,
 recorded_at timestamptz not null default clock_timestamp(),
 primary key(order_id,revision),
 check(original_end>original_start),
 check(retained_end between original_start and original_end)
);
alter table private.finance_v2_refund_access_adjustments enable row level security;
revoke all on private.finance_v2_refund_access_adjustments from public,anon,authenticated,service_role;
create trigger finance_v2_refund_access_immutable before update or delete on private.finance_v2_refund_access_adjustments for each row execute function private.finance_v2_refund_commission_immutable();

-- Partial refund: explicit retained validity decision, not inferred from rupees.
-- Full refund: no paid time from that order. Earlier and later orders stay intact.
create function private.finance_v2_decide_refund_access(p_order uuid,p_revision integer,p_refunded bigint,p_retained_end timestamptz,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare actor uuid:=private.finance_v2_require_owner(); o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; s private.finance_v2_settlements%rowtype; r private.finance_v2_refund_access_adjustments%rowtype; total bigint; prev integer; why text:=btrim(coalesce(p_reason,''));
begin
 if p_order is null or p_revision is null or p_revision<0 or p_refunded is null or p_refunded<=0 or p_retained_end is null or not isfinite(p_retained_end) or char_length(why) not between 8 and 1000 then raise exception 'refund_access_invalid';end if;
 select * into strict o from private.finance_v2_orders where id=p_order and payment_mode='test' and currency='INR' and status='fulfilled';
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into strict c from private.finance_v2_captures where order_id=o.id;
 select * into strict s from private.finance_v2_settlements where order_id=o.id and account_id=o.account_id and project_id=o.project_id and package_id=o.package_id;
 if c.amount_minor is distinct from o.amount_minor or c.currency is distinct from o.currency or s.starts_at is null or s.expires_at is distinct from s.starts_at+make_interval(hours=>o.duration_days*24) then raise exception 'refund_access_identity_changed';end if;
 select coalesce(sum(amount_minor),0) into total from private.finance_v2_refunds where order_id=o.id;
 if total<>p_refunded or total>c.amount_minor then raise exception 'refund_access_evidence_changed';end if;
 if p_retained_end<s.starts_at or p_retained_end>s.expires_at or (total=c.amount_minor and p_retained_end<>s.starts_at) then raise exception 'refund_access_end_invalid';end if;
 select * into r from private.finance_v2_refund_access_adjustments where order_id=o.id order by revision desc limit 1;
 prev:=coalesce(r.revision,0);
 if prev>0 and (r.refunded_minor,r.retained_end,r.reason) is not distinct from (total,p_retained_end,why) and p_revision in (prev,prev-1) then
 return jsonb_build_object('order_id',o.id,'revision',prev,'retained_end',r.retained_end,'duplicate',true);
 end if;
 if prev<>p_revision then raise exception 'refund_access_revision_changed';end if;
 if prev>0 and (total<r.refunded_minor or p_retained_end>r.retained_end) then raise exception 'refund_access_regression';end if;
 insert into private.finance_v2_refund_access_adjustments(order_id,revision,refunded_minor,original_start,original_end,retained_end,reason,reviewed_by)
 values(o.id,prev+1,total,s.starts_at,s.expires_at,p_retained_end,why,actor);
 return jsonb_build_object('order_id',o.id,'revision',prev+1,'retained_end',p_retained_end,'duplicate',false);
end $f$;

-- Read-only evidence projection. No grant is inferred from coverage_starts_at:
-- that field may contain a trial, legacy carryover or earlier paid settlement.
-- Those entitlements remain governed by their own proof. No automatic reflow
-- of later purchases; preserving their exact intervals avoids double counting.
create function private.finance_v2_refund_paid_intervals(p_account uuid,p_project uuid)
returns table(order_id uuid,starts_at timestamptz,original_end timestamptz,retained_end timestamptz,refunded_minor bigint,review_required boolean)
language sql stable set search_path='' as $f$
 select o.id,s.starts_at,s.expires_at,
 case when f.total=0 then s.expires_at when f.total=c.amount_minor then s.starts_at
 when f.total<c.amount_minor and r.refunded_minor=f.total and r.original_start=s.starts_at and r.original_end=s.expires_at then r.retained_end else null end,
 f.total,
 f.total>c.amount_minor or (f.total>0 and f.total<c.amount_minor and (r.refunded_minor is distinct from f.total or r.original_start is distinct from s.starts_at or r.original_end is distinct from s.expires_at))
 from private.finance_v2_orders o
 join private.finance_v2_settlements s on s.order_id=o.id and s.account_id=o.account_id and s.project_id=o.project_id and s.package_id=o.package_id
 join private.finance_v2_captures c on c.order_id=o.id and c.amount_minor=o.amount_minor and c.currency=o.currency
 cross join lateral(select coalesce(sum(amount_minor),0) total from private.finance_v2_refunds f where f.order_id=o.id) f
 left join lateral(select * from private.finance_v2_refund_access_adjustments r where r.order_id=o.id order by revision desc limit 1) r on true
 where o.account_id=p_account and o.project_id=p_project and o.payment_mode='test' and o.currency='INR' and o.status='fulfilled'
 and s.expires_at=s.starts_at+make_interval(hours=>o.duration_days*24)
 order by s.starts_at,o.id
$f$;
revoke all on function private.finance_v2_decide_refund_access(uuid,integer,bigint,timestamptz,text),private.finance_v2_refund_paid_intervals(uuid,uuid) from public,anon,authenticated,service_role;
commit;
