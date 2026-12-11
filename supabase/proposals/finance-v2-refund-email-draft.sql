-- Phase 14: opt-in email delivery reservations. Testing001 draft only.
-- No automatic retries after an ambiguous provider response. No email addresses
-- or credentials stored here. In-app refund updates are independent of email.
begin;
create table private.finance_v2_refund_email_attempts(
 request_id uuid not null,
 event text not null,
 attempt_id uuid not null unique default gen_random_uuid(),
 reserved_at timestamptz not null default clock_timestamp(),
 primary key(request_id,event),
 foreign key(request_id,event) references private.finance_v2_refund_notifications(request_id,event)
);
create table private.finance_v2_refund_email_results(
 attempt_id uuid primary key references private.finance_v2_refund_email_attempts(attempt_id),
 outcome text not null check(outcome in ('accepted','uncertain','skipped')),
 provider_message_id text check(char_length(provider_message_id) between 1 and 300),
 recorded_at timestamptz not null default clock_timestamp(),
 check((outcome='accepted')=(provider_message_id is not null))
);
alter table private.finance_v2_refund_email_attempts enable row level security;
alter table private.finance_v2_refund_email_results enable row level security;
revoke all on private.finance_v2_refund_email_attempts,private.finance_v2_refund_email_results from public,anon,authenticated,service_role;
create trigger finance_v2_refund_email_attempt_immutable before update or delete on private.finance_v2_refund_email_attempts for each row execute function private.finance_v2_refund_commission_immutable();
create trigger finance_v2_refund_email_result_immutable before update or delete on private.finance_v2_refund_email_results for each row execute function private.finance_v2_refund_commission_immutable();

create function private.finance_v2_reserve_refund_email(p_request uuid,p_event text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare n private.finance_v2_refund_notifications%rowtype; a private.finance_v2_refund_email_attempts%rowtype;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'refund_email_service_required' using errcode='42501';end if;
 perform private.finance_v2_require_refund_release();
 select * into strict n from private.finance_v2_refund_notifications where request_id=p_request and event=p_event;
 -- Existing reservations can never authorize another outbound call. A worker
 -- crash is ambiguous and requires inspection rather than re-sending.
 insert into private.finance_v2_refund_email_attempts(request_id,event)
 values(n.request_id,n.event) on conflict(request_id,event) do nothing returning * into a;
 if not found then return jsonb_build_object('claimed',false);end if;
 return jsonb_build_object('claimed',true,'attempt_id',a.attempt_id,'request_id',n.request_id,'event',n.event,'amount_minor',n.amount_minor);
end $f$;
create function private.finance_v2_record_refund_email(p_attempt uuid,p_outcome text,p_message text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare r private.finance_v2_refund_email_results%rowtype;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'refund_email_service_required' using errcode='42501';end if;
 if p_outcome is null or p_outcome not in ('accepted','uncertain','skipped') or (p_outcome='accepted') is distinct from (p_message is not null) or (p_message is not null and char_length(p_message) not between 1 and 300) then raise exception 'refund_email_result_invalid';end if;
 perform 1 from private.finance_v2_refund_email_attempts where attempt_id=p_attempt for update;
 if not found then raise exception 'refund_email_attempt_missing';end if;
 select * into r from private.finance_v2_refund_email_results where attempt_id=p_attempt;
 if found then
  if (r.outcome,r.provider_message_id) is distinct from (p_outcome,p_message) then raise exception 'refund_email_result_conflict';end if;
  return jsonb_build_object('recorded',true,'duplicate',true);
 end if;
 insert into private.finance_v2_refund_email_results(attempt_id,outcome,provider_message_id) values(p_attempt,p_outcome,p_message);
 return jsonb_build_object('recorded',true,'duplicate',false);
end $f$;
revoke all on function private.finance_v2_reserve_refund_email(uuid,text),private.finance_v2_record_refund_email(uuid,text,text) from public,anon,authenticated,service_role;

-- Owner-authorized single-event test worker; no recipient input or raw addresses.
create function public.finance_v2_owner_refund_email_target()
returns jsonb language plpgsql security definer set search_path='' as $f$
declare v_actor uuid:=private.finance_v2_require_owner(); v_target jsonb;
begin
 perform private.finance_v2_require_refund_release();
 select jsonb_build_object('request_id',n.request_id,'event',n.event) into v_target
 from private.finance_v2_refund_notifications n
 join private.finance_v2_refund_requests r on r.id=n.request_id and r.account_id=n.account_id
 join private.finance_v2_orders o on o.id=r.order_id and o.account_id=r.account_id and o.payment_mode='test'
 where not exists(select 1 from private.finance_v2_refund_email_attempts a where a.request_id=n.request_id and a.event=n.event)
 order by n.occurred_at,n.request_id,n.event limit 1;
 return v_target;
end $f$;
create function public.finance_v2_claim_refund_email(p_request uuid,p_event text)
returns jsonb language plpgsql security definer set search_path='' as $f$
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'refund_email_service_required' using errcode='42501';end if;
 return private.finance_v2_reserve_refund_email(p_request,p_event);
end $f$;
create function public.finance_v2_finish_refund_email(p_attempt uuid,p_outcome text,p_message text)
returns jsonb language plpgsql security definer set search_path='' as $f$
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'refund_email_service_required' using errcode='42501';end if;
 return private.finance_v2_record_refund_email(p_attempt,p_outcome,p_message);
end $f$;
revoke all on function public.finance_v2_owner_refund_email_target(),public.finance_v2_claim_refund_email(uuid,text),public.finance_v2_finish_refund_email(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_refund_email_target() to authenticated;
grant execute on function public.finance_v2_claim_refund_email(uuid,text),public.finance_v2_finish_refund_email(uuid,text,text) to service_role;

commit;
