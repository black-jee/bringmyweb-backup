-- Phase 13: transactional refund notifications. Draft, not deployed.
-- Event rows are immutable; no recipient address, payment credentials, customer
-- free-text or owner private notes are copied into the notification ledger.
-- Email delivery is deliberately not enabled by this proposal.
begin;
create table private.finance_v2_refund_notifications(
 request_id uuid not null references private.finance_v2_refund_requests(id),
 event text not null check(event in ('requested','approved','rejected','processed')),
 account_id uuid not null,
 amount_minor integer check(amount_minor is null or amount_minor>=0),
 occurred_at timestamptz not null default clock_timestamp(),
 primary key(request_id,event),
 check((event='requested' and amount_minor is null) or (event='rejected' and amount_minor=0) or (event in ('approved','processed') and amount_minor>0))
);
create index finance_v2_refund_notifications_account on private.finance_v2_refund_notifications(account_id,occurred_at desc,request_id);
alter table private.finance_v2_refund_notifications enable row level security;
revoke all on private.finance_v2_refund_notifications from public,anon,authenticated,service_role;
create trigger finance_v2_refund_notification_immutable before update or delete on private.finance_v2_refund_notifications for each row execute function private.finance_v2_refund_commission_immutable();

create function private.finance_v2_enqueue_refund_notification()
returns trigger language plpgsql security definer set search_path='' as $f$
declare v_amount integer; v_event text:=new.status;
begin
 if tg_op='UPDATE' then
  if old.status=new.status then return new;end if;
  if not ((old.status='requested' and new.status in ('approved','rejected')) or (old.status='approved' and new.status='processed')) then raise exception 'refund_notification_transition_invalid';end if;
 elsif new.status<>'requested' then raise exception 'refund_notification_initial_state_invalid';
 end if;
 if v_event in ('approved','rejected') then
  select d.approved_minor into strict v_amount from private.finance_v2_refund_decisions d where d.request_id=new.id and d.decision=v_event;
 elsif v_event='processed' then
  select c.refunded_minor into strict v_amount from private.finance_v2_refund_completions c where c.request_id=new.id and c.order_id=new.order_id;
 end if;
 insert into private.finance_v2_refund_notifications(request_id,event,account_id,amount_minor)
 values(new.id,v_event,new.account_id,v_amount);
 return new;
end $f$;
create trigger finance_v2_refund_notification_event after insert or update of status on private.finance_v2_refund_requests for each row execute function private.finance_v2_enqueue_refund_notification();
revoke all on function private.finance_v2_enqueue_refund_notification() from public,anon,authenticated,service_role;

create function public.finance_v2_my_refund_notifications(p_limit integer default 30)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare v_actor uuid:=auth.uid(); v_result jsonb;
begin
 perform private.finance_v2_require_refund_release();
 if v_actor is null or not coalesce(private.is_active_account(),false) then raise exception 'refund_sign_in_required' using errcode='42501';end if;
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'refund_notifications_page_invalid';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.occurred_at desc,x.request_id,x.event),'[]'::jsonb) into v_result
 from (select n.request_id,n.event,n.amount_minor,n.occurred_at,r.order_id
 from private.finance_v2_refund_notifications n join private.finance_v2_refund_requests r on r.id=n.request_id and r.account_id=n.account_id
 join private.finance_v2_orders o on o.id=r.order_id and o.account_id=n.account_id and o.payment_mode='test'
 where n.account_id=v_actor order by n.occurred_at desc,n.request_id,n.event limit p_limit)x;
 return v_result;
end $f$;
revoke all on function public.finance_v2_my_refund_notifications(integer) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_my_refund_notifications(integer) to authenticated;
commit;
