-- Phase 9: single refund-adjusted affiliate withdrawal lifecycle.
-- Testing001 proposal, no public grants. Requires old withdrawal cutover,
-- corrected partial-refund eligibility, release integration and acceptance.
begin;
create table private.finance_v2_net_withdrawal_requests(
 id uuid primary key,
 affiliate_id uuid not null,
 evidence_token text not null check(evidence_token~'^[a-f0-9]{32}$'),
 gross_minor bigint not null check(gross_minor>0),
 recovery_minor bigint not null check(recovery_minor>=0),
 cash_minor bigint not null check(cash_minor>=50000),
 destination text not null check(destination~'^[a-z0-9._-]{2,80}@test$'),
 requested_at timestamptz not null default clock_timestamp(),
 status text not null default 'requested' check(status in ('requested','approved','recorded','rejected')),
 check(cash_minor=gross_minor-recovery_minor)
);
create unique index finance_v2_net_one_open_request on private.finance_v2_net_withdrawal_requests(affiliate_id) where status in ('requested','approved');
create table private.finance_v2_net_withdrawal_events(
 request_id uuid not null references private.finance_v2_net_withdrawal_requests(id),
 action text not null check(action in ('approved','recorded','rejected')),
 actor uuid not null,
 reason text not null check(char_length(reason) between 8 and 1000),
 recorded_at timestamptz not null default clock_timestamp(),
 primary key(request_id,action)
);
alter table private.finance_v2_net_withdrawal_requests enable row level security;
alter table private.finance_v2_net_withdrawal_events enable row level security;
revoke all on private.finance_v2_net_withdrawal_requests,private.finance_v2_net_withdrawal_events from public,anon,authenticated,service_role;
create trigger finance_v2_net_event_immutable before update or delete on private.finance_v2_net_withdrawal_events for each row execute function private.finance_v2_refund_commission_immutable();

-- Lock affiliate first, then every known referred customer in sorted order.
-- The original net quote includes the paid history, not just today's candidates.
create function private.finance_v2_locked_net_quote(p_affiliate uuid)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare v_accounts uuid[]; v_customer uuid;
begin
 if p_affiliate is null then raise exception 'net_withdrawal_identity_required';end if;
 perform pg_advisory_xact_lock(hashtextextended('bmw-affiliate:'||p_affiliate::text,0));
 select array_agg(distinct a.account_id order by a.account_id) into v_accounts from private.finance_v2_first_acquisitions a where a.affiliate_id=p_affiliate and a.eligibility='referred';
 if coalesce(cardinality(v_accounts),0)>1000 then raise exception 'net_withdrawal_scope_review';end if;
 foreach v_customer in array coalesce(v_accounts,array[]::uuid[]) loop
  perform pg_advisory_xact_lock(hashtextextended(v_customer::text,0));
 end loop;
 if v_accounts is distinct from (select array_agg(distinct a.account_id order by a.account_id) from private.finance_v2_first_acquisitions a where a.affiliate_id=p_affiliate and a.eligibility='referred') then raise exception 'net_withdrawal_scope_changed';end if;
 return private.finance_v2_net_withdrawal_quote(p_affiliate,coalesce(v_accounts,array[]::uuid[]));
end $f$;
create function private.finance_v2_net_destination(p_affiliate uuid)
returns text language plpgsql security definer set search_path='' as $f$
declare v_destination text;
begin
 perform 1 from private.bmw_affiliates b join auth.users u on u.id=b.owner_user_id
 where b.id=p_affiliate and b.status='active' and (u.banned_until is null or u.banned_until<=now())
 and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id) for share of b;
 if not found then raise exception 'net_withdrawal_affiliate_unavailable';end if;
 select d.vpa into strict v_destination from private.bmw_test_affiliate_destinations d where d.affiliate_id=p_affiliate and d.status='approved' and d.vpa~'^[a-z0-9._-]{2,80}@test$' for share;
 return v_destination;
end $f$;
create function private.finance_v2_request_net_withdrawal(p_request uuid,p_token text,p_cash bigint)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare v_affiliate uuid:=private.bmw_test_affiliate_my_active(); v_quote jsonb; v_row private.finance_v2_net_withdrawal_requests%rowtype; v_destination text;
begin
 if p_request is null or p_token is null or p_token!~'^[a-f0-9]{32}$' or p_cash is null or p_cash<50000 then raise exception 'net_withdrawal_invalid';end if;
 select * into v_row from private.finance_v2_net_withdrawal_requests where id=p_request;
 if found then
  if (v_row.affiliate_id,v_row.evidence_token,v_row.cash_minor) is distinct from (v_affiliate,p_token,p_cash) then raise exception 'net_withdrawal_request_conflict';end if;
  return jsonb_build_object('id',v_row.id,'status',v_row.status,'cash_minor',v_row.cash_minor,'simulation',true,'payable',false);
 end if;
 if exists(select 1 from private.finance_v2_net_withdrawal_requests where affiliate_id=v_affiliate and status in ('requested','approved')) then raise exception 'net_withdrawal_open_request';end if;
 v_quote:=private.finance_v2_locked_net_quote(v_affiliate);
 v_destination:=private.finance_v2_net_destination(v_affiliate);
 if v_quote->>'token' is distinct from p_token or (v_quote->>'eligible')::boolean is distinct from true or (v_quote->>'net_minor')::bigint is distinct from p_cash then raise exception 'net_withdrawal_quote_changed';end if;
 insert into private.finance_v2_net_withdrawal_requests(id,affiliate_id,evidence_token,gross_minor,recovery_minor,cash_minor,destination)
 values(p_request,v_affiliate,p_token,(v_quote->>'gross_minor')::bigint,(v_quote->>'recovery_due_minor')::bigint,p_cash,v_destination) returning * into v_row;
 return jsonb_build_object('id',v_row.id,'status',v_row.status,'cash_minor',v_row.cash_minor,'simulation',true,'payable',false);
end $f$;
create function private.finance_v2_review_net_withdrawal(p_request uuid,p_expected text,p_action text,p_reason text,p_reference text default null)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare v_actor uuid:=private.finance_v2_require_owner(); v_affiliate uuid; v_row private.finance_v2_net_withdrawal_requests%rowtype; v_quote jsonb; v_proof jsonb; v_reason text:=btrim(coalesce(p_reason,'')); v_next text;
begin
 if p_action is null or p_action not in ('approve','record','reject') or p_expected is null or char_length(v_reason) not between 8 and 1000 then raise exception 'net_withdrawal_decision_invalid';end if;
 select affiliate_id into strict v_affiliate from private.finance_v2_net_withdrawal_requests where id=p_request;
 perform pg_advisory_xact_lock(hashtextextended('bmw-affiliate:'||v_affiliate::text,0));
 select * into strict v_row from private.finance_v2_net_withdrawal_requests where id=p_request for update;
 if v_row.status='recorded' and p_action='record' then
  if not exists(select 1 from private.finance_v2_net_withdrawal_receipts r where r.id=p_request and r.reference=p_reference and r.cash_minor=v_row.cash_minor) then raise exception 'net_withdrawal_receipt_conflict';end if;
  return jsonb_build_object('id',v_row.id,'status',v_row.status,'cash_minor',v_row.cash_minor,'simulation',true,'payable',false);
 end if;
 if v_row.status is distinct from p_expected or v_row.status not in ('requested','approved') then raise exception 'net_withdrawal_status_changed';end if;
 if p_action='reject' then v_next:='rejected';
 else
  if (p_action='approve' and v_row.status<>'requested') or (p_action='record' and v_row.status<>'approved') then raise exception 'net_withdrawal_transition_invalid';end if;
  v_quote:=private.finance_v2_locked_net_quote(v_affiliate);
  if private.finance_v2_net_destination(v_affiliate) is distinct from v_row.destination or v_quote->>'token' is distinct from v_row.evidence_token or (v_quote->>'eligible')::boolean is distinct from true or (v_quote->>'net_minor')::bigint is distinct from v_row.cash_minor then raise exception 'net_withdrawal_quote_changed';end if;
  if p_action='approve' then v_next:='approved';
  else
   v_proof:=private.finance_v2_record_net_withdrawal_simulation(v_affiliate,v_row.id,v_row.evidence_token,v_row.cash_minor,p_reference);
   if v_proof->>'id' is distinct from v_row.id::text or (v_proof->>'cash_minor')::bigint is distinct from v_row.cash_minor or (v_proof->>'simulation')::boolean is distinct from true or (v_proof->>'payable')::boolean is distinct from false then raise exception 'net_withdrawal_record_unconfirmed';end if;
   v_next:='recorded';
  end if;
 end if;
 insert into private.finance_v2_net_withdrawal_events(request_id,action,actor,reason) values(v_row.id,v_next,v_actor,v_reason);
 update private.finance_v2_net_withdrawal_requests set status=v_next where id=v_row.id;
 return jsonb_build_object('id',v_row.id,'status',v_next,'cash_minor',v_row.cash_minor,'simulation',true,'payable',false);
end $f$;
revoke all on function private.finance_v2_locked_net_quote(uuid),private.finance_v2_net_destination(uuid),private.finance_v2_request_net_withdrawal(uuid,text,bigint),private.finance_v2_review_net_withdrawal(uuid,text,text,text,text) from public,anon,authenticated,service_role;
commit;
