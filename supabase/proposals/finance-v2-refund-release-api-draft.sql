-- Phase 7A: gated authenticated API and old-withdrawal write fence.
-- Draft only; install only in Testing001 after review, leave release closed.
-- No release setter, no service execution endpoint, no provider POST exposure.
begin;
create table private.finance_v2_refund_release(
 singleton boolean primary key default true check(singleton),
 target text not null default 'Testing001' check(target='Testing001'),
 enabled boolean not null default false,
 withdrawal_cutover_ready boolean not null default false,
 publishing_cutover_ready boolean not null default false,
 provider_acceptance_ready boolean not null default false,
 retention_ready boolean not null default false,
 policy_ready boolean not null default false,
 check(not enabled or (withdrawal_cutover_ready and publishing_cutover_ready and provider_acceptance_ready and retention_ready and policy_ready))
);
insert into private.finance_v2_refund_release(singleton) values(true);
alter table private.finance_v2_refund_release enable row level security;
revoke all on private.finance_v2_refund_release from public,anon,authenticated,service_role;
create function private.finance_v2_refund_release_ready()
returns boolean language sql stable security definer set search_path='' as $f$
 select exists(select 1 from private.finance_v2_refund_release where singleton and target='Testing001' and enabled and withdrawal_cutover_ready and publishing_cutover_ready and provider_acceptance_ready and retention_ready and policy_ready)
$f$;
create function private.finance_v2_require_refund_release()
returns void language plpgsql security definer set search_path='' as $f$
begin
 -- Lock the release record through the full mutation, preventing release change
 -- during a request/decision. No browser-provided readiness assertion is trusted.
 if not exists(select 1 from private.finance_v2_refund_release where singleton and target='Testing001' and enabled and withdrawal_cutover_ready and publishing_cutover_ready and provider_acceptance_ready and retention_ready and policy_ready for share) then raise exception 'finance_v2_refund_release_closed' using errcode='55000';end if;
end $f$;
create function public.finance_v2_refund_capability()
returns jsonb language plpgsql security definer set search_path='' as $f$
begin
 if auth.uid() is null or not coalesce(private.is_active_account(),false) then raise exception 'refund_sign_in_required' using errcode='42501';end if;
 return jsonb_build_object('mode','test','target','Testing001','released',private.finance_v2_refund_release_ready());
end $f$;
create function public.finance_v2_submit_refund_request(p_order uuid,p_key uuid,p_reason text,p_details text)
returns jsonb language plpgsql security definer set search_path='' as $f$
begin
 perform private.finance_v2_require_refund_release();
 return private.finance_v2_request_refund(p_order,p_key,p_reason,p_details);
end $f$;
create function public.finance_v2_list_refund_requests(p_order uuid)
returns jsonb language plpgsql security definer set search_path='' as $f$
begin
 perform private.finance_v2_require_refund_release();
 return private.finance_v2_my_refund_requests(p_order);
end $f$;
create function public.finance_v2_list_owner_refunds(p_limit integer,p_offset integer)
returns jsonb language plpgsql security definer set search_path='' as $f$
begin
 perform private.finance_v2_require_refund_release();
 return private.finance_v2_owner_refund_queue(p_limit,p_offset);
end $f$;
create function public.finance_v2_review_refund_request(p_request uuid,p_decision text,p_amount integer,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $f$
begin
 perform private.finance_v2_require_refund_release();
 if p_decision='approved' and (p_amount is null or p_amount<100) then raise exception 'refund_execution_amount_invalid';end if;
 return private.finance_v2_decide_refund(p_request,p_decision,p_amount,p_reason);
end $f$;
revoke all on function private.finance_v2_refund_release_ready(),private.finance_v2_require_refund_release() from public,anon,authenticated,service_role;
revoke all on function public.finance_v2_refund_capability(),public.finance_v2_submit_refund_request(uuid,uuid,text,text),public.finance_v2_list_refund_requests(uuid),public.finance_v2_list_owner_refunds(integer,integer),public.finance_v2_review_refund_request(uuid,text,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_refund_capability(),public.finance_v2_submit_refund_request(uuid,uuid,text,text),public.finance_v2_list_refund_requests(uuid),public.finance_v2_list_owner_refunds(integer,integer),public.finance_v2_review_refund_request(uuid,text,integer,text) to authenticated;

-- Defense in depth: once cutover is enabled, no old gross withdrawal or
-- per-order payout write may bypass net recovery. Rejecting existing requests
-- remains possible via UPDATE and cancellation ledger, never by deleting receipts.
-- Keep fence active after closing intake if any request or net receipt exists.
create function private.finance_v2_old_payout_write_fence()
returns trigger language plpgsql security definer set search_path='' as $f$
begin
 perform 1 from private.finance_v2_refund_release where singleton for share;
 if exists(select 1 from private.finance_v2_refund_release where singleton and (enabled or withdrawal_cutover_ready))
 or exists(select 1 from private.finance_v2_refund_requests)
 or exists(select 1 from private.finance_v2_net_withdrawal_receipts) then
 raise exception 'finance_v2_old_payout_path_retired' using errcode='55000';end if;
 return new;
end $f$;
revoke all on function private.finance_v2_old_payout_write_fence() from public,anon,authenticated,service_role;
create trigger finance_v2_old_payout_write_fence before insert on private.finance_v2_test_payout_approvals for each row execute function private.finance_v2_old_payout_write_fence();
create trigger finance_v2_old_payout_write_fence before insert on private.finance_v2_test_payout_receipts for each row execute function private.finance_v2_old_payout_write_fence();
create trigger finance_v2_old_payout_write_fence before insert on private.finance_v2_withdrawal_requests for each row execute function private.finance_v2_old_payout_write_fence();
create trigger finance_v2_old_payout_write_fence before insert on private.finance_v2_withdrawal_items for each row execute function private.finance_v2_old_payout_write_fence();

-- Provider execution requires both owner MFA and an explicitly released database.
-- The authenticated caller can claim only an existing approved request, and cannot
-- change the amount or supply any provider identifiers. No service-role grant.
create function public.finance_v2_prepare_refund_submission(p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $f$
begin
 perform private.finance_v2_require_refund_release();
 return private.finance_v2_prepare_refund_execution(p_request);
end $f$;
revoke all on function public.finance_v2_prepare_refund_submission(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_prepare_refund_submission(uuid) to authenticated;
create function public.finance_v2_claim_refund_submission(p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $f$
begin
 perform private.finance_v2_require_refund_release();
 return private.finance_v2_claim_refund_submission(p_request);
end $f$;
revoke all on function public.finance_v2_claim_refund_submission(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_claim_refund_submission(uuid) to authenticated;


-- Read-only recovery remains available to the owner after intake is closed.
-- Existing submission permits, not a new execution intent, authorize lookup.
create function public.finance_v2_refund_recovery_target(p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare v_actor uuid:=private.finance_v2_require_owner(); v_result jsonb;
begin
 select to_jsonb(i)-'actor'-'created_at' into strict v_result
 from private.finance_v2_refund_execution_intents i
 join private.finance_v2_refund_submission_permits p on p.request_id=i.request_id
 join private.finance_v2_refund_requests r on r.id=i.request_id and r.status in ('approved','processed')
 join private.finance_v2_orders o on o.id=i.order_id and o.payment_mode='test' and o.currency='INR' and o.account_id=r.account_id
 where i.request_id=p_request;
 return v_result;
end $f$;
revoke all on function public.finance_v2_refund_recovery_target(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_refund_recovery_target(uuid) to authenticated;
-- Service-only recording of independently verified exact provider evidence.
-- Ledger ingest and observation are committed together or neither is recorded.
create function public.finance_v2_record_refund_recovery(p_request uuid,p_refund text,p_payment text,p_provider_order text,p_amount integer,p_capture_amount integer,p_currency text,p_receipt text,p_created timestamptz,p_hash text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare i private.finance_v2_refund_execution_intents%rowtype; o private.finance_v2_orders%rowtype; v_ledger jsonb; v_observation jsonb;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'refund_execution_service_required' using errcode='42501';end if;
 select * into strict i from private.finance_v2_refund_execution_intents where request_id=p_request;
 select * into strict o from private.finance_v2_orders where id=i.order_id and payment_mode='test' and currency='INR';
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 if not exists(select 1 from private.finance_v2_refund_submission_permits where request_id=p_request)
 or not exists(select 1 from private.finance_v2_refund_requests r where r.id=p_request and r.order_id=o.id and r.account_id=o.account_id and r.status in ('approved','processed'))
 or (i.provider_payment,i.provider_order,i.amount_minor,i.captured_minor,'INR'::text,i.receipt) is distinct from (p_payment,p_provider_order,p_amount,p_capture_amount,p_currency,p_receipt)
 or p_refund is null or p_refund!~'^rfnd_[A-Za-z0-9_-]{1,120} p_hash is null or p_hash!~'^[a-f0-9]{64} p_created is null or not isfinite(p_created) or p_created>clock_timestamp()
 then raise exception 'refund_recovery_identity_mismatch';end if;
 v_ledger:=public.finance_v2_ingest_processed_refund(o.id,p_refund,p_payment,p_provider_order,p_amount,p_capture_amount,p_currency,p_created,p_hash);
 if (v_ledger->>'recorded')::boolean is distinct from true or v_ledger->>'order_id' is distinct from o.id::text then raise exception 'refund_recovery_ledger_unconfirmed';end if;
 v_observation:=private.finance_v2_observe_refund_execution(p_request,p_refund,'processed',p_hash);
 return jsonb_build_object('recorded',true,'duplicate',(v_observation->>'duplicate')::boolean,'order_id',o.id,'status','reconciling');
end $f$;
revoke all on function public.finance_v2_record_refund_recovery(uuid,text,text,text,integer,integer,text,text,timestamptz,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_record_refund_recovery(uuid,text,text,text,integer,integer,text,text,timestamptz,text) to service_role;

commit;
 or p_hash is null or p_hash!~'^[a-f0-9]{64} or p_created is null or not isfinite(p_created) or p_created>clock_timestamp()
 then raise exception 'refund_recovery_identity_mismatch';end if;
 v_ledger:=public.finance_v2_ingest_processed_refund(o.id,p_refund,p_payment,p_provider_order,p_amount,p_capture_amount,p_currency,p_created,p_hash);
 if (v_ledger->>'recorded')::boolean is distinct from true or v_ledger->>'order_id' is distinct from o.id::text then raise exception 'refund_recovery_ledger_unconfirmed';end if;
 v_observation:=private.finance_v2_observe_refund_execution(p_request,p_refund,'processed',p_hash);
 return jsonb_build_object('recorded',true,'duplicate',(v_observation->>'duplicate')::boolean,'order_id',o.id,'status','reconciling');
end $f$;
revoke all on function public.finance_v2_record_refund_recovery(uuid,text,text,text,integer,integer,text,text,timestamptz,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_record_refund_recovery(uuid,text,text,text,integer,integer,text,text,timestamptz,text) to service_role;

commit;
 or p_created is null or not isfinite(p_created) or p_created>clock_timestamp()
 then raise exception 'refund_recovery_identity_mismatch';end if;
 v_ledger:=public.finance_v2_ingest_processed_refund(o.id,p_refund,p_payment,p_provider_order,p_amount,p_capture_amount,p_currency,p_created,p_hash);
 if (v_ledger->>'recorded')::boolean is distinct from true or v_ledger->>'order_id' is distinct from o.id::text then raise exception 'refund_recovery_ledger_unconfirmed';end if;
 v_observation:=private.finance_v2_observe_refund_execution(p_request,p_refund,'processed',p_hash);
 return jsonb_build_object('recorded',true,'duplicate',(v_observation->>'duplicate')::boolean,'order_id',o.id,'status','reconciling');
end $f$;
revoke all on function public.finance_v2_record_refund_recovery(uuid,text,text,text,integer,integer,text,text,timestamptz,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_record_refund_recovery(uuid,text,text,text,integer,integer,text,text,timestamptz,text) to service_role;

commit;
 or p_hash is null or p_hash!~'^[a-f0-9]{64} p_created is null or not isfinite(p_created) or p_created>clock_timestamp()
 then raise exception 'refund_recovery_identity_mismatch';end if;
 v_ledger:=public.finance_v2_ingest_processed_refund(o.id,p_refund,p_payment,p_provider_order,p_amount,p_capture_amount,p_currency,p_created,p_hash);
 if (v_ledger->>'recorded')::boolean is distinct from true or v_ledger->>'order_id' is distinct from o.id::text then raise exception 'refund_recovery_ledger_unconfirmed';end if;
 v_observation:=private.finance_v2_observe_refund_execution(p_request,p_refund,'processed',p_hash);
 return jsonb_build_object('recorded',true,'duplicate',(v_observation->>'duplicate')::boolean,'order_id',o.id,'status','reconciling');
end $f$;
revoke all on function public.finance_v2_record_refund_recovery(uuid,text,text,text,integer,integer,text,text,timestamptz,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_record_refund_recovery(uuid,text,text,text,integer,integer,text,text,timestamptz,text) to service_role;

commit;
 or p_created is null or not isfinite(p_created) or p_created>clock_timestamp()
 then raise exception 'refund_recovery_identity_mismatch';end if;
 v_ledger:=public.finance_v2_ingest_processed_refund(o.id,p_refund,p_payment,p_provider_order,p_amount,p_capture_amount,p_currency,p_created,p_hash);
 if (v_ledger->>'recorded')::boolean is distinct from true or v_ledger->>'order_id' is distinct from o.id::text then raise exception 'refund_recovery_ledger_unconfirmed';end if;
 v_observation:=private.finance_v2_observe_refund_execution(p_request,p_refund,'processed',p_hash);
 return jsonb_build_object('recorded',true,'duplicate',(v_observation->>'duplicate')::boolean,'order_id',o.id,'status','reconciling');
end $f$;
revoke all on function public.finance_v2_record_refund_recovery(uuid,text,text,text,integer,integer,text,text,timestamptz,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_record_refund_recovery(uuid,text,text,text,integer,integer,text,text,timestamptz,text) to service_role;


-- Owner finalization is a distinct action, not a second provider submission.
-- Recovery of already processed refunds is permitted while new intake is closed.
create function public.finance_v2_owner_refund_finalization_context(p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare v_actor uuid:=private.finance_v2_require_owner(); v_result jsonb;
begin
 select jsonb_build_object('request_id',r.id,'approved_minor',i.amount_minor,'captured_minor',i.captured_minor,
 'cumulative_minor',f.total,'full_refund',f.total=i.captured_minor,
 'has_settlement',s.order_id is not null,'starts_at',s.starts_at,'expires_at',s.expires_at,
 'referred',exists(select 1 from private.finance_v2_first_acquisitions a where a.order_id=o.id and a.account_id=o.account_id and a.eligibility='referred' and a.affiliate_id is not null),
 'retained_end_limit',case when s.order_id is null then null else coalesce((select x.retained_end from private.finance_v2_refund_access_adjustments x where x.order_id=o.id order by x.revision desc limit 1),s.expires_at) end)
 into strict v_result
 from private.finance_v2_refund_requests r
 join private.finance_v2_refund_execution_intents i on i.request_id=r.id and i.order_id=r.order_id
 join private.finance_v2_orders o on o.id=i.order_id and o.account_id=r.account_id and o.payment_mode='test' and o.currency='INR'
 join private.finance_v2_refund_execution_observations z on z.request_id=r.id and z.state='processed'
 join private.finance_v2_refunds vf on vf.order_id=o.id and vf.refund_id=z.provider_refund and vf.provider_payment_id=i.provider_payment and vf.amount_minor=i.amount_minor and vf.currency='INR'
 left join private.finance_v2_settlements s on s.order_id=o.id and s.account_id=o.account_id and s.project_id=o.project_id
 cross join lateral(select coalesce(sum(amount_minor),0) total from private.finance_v2_refunds where order_id=o.id) f
 where r.id=p_request and r.status='approved' and f.total=i.baseline_refunded_minor+i.amount_minor and f.total<=i.captured_minor;
 return v_result;
end $f$;
create function public.finance_v2_owner_finalize_refund(p_request uuid,p_retained_end timestamptz,p_retained_tax integer,p_retained_gateway integer,p_reference text,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $f$
begin
 -- The underlying function checks MFA, immutable provider evidence, exact
 -- cumulative amount, retained costs and entitlement adjustments atomically.
 return private.finance_v2_finalize_refund(p_request,p_retained_end,p_retained_tax,p_retained_gateway,p_reference,p_reason);
end $f$;
revoke all on function public.finance_v2_owner_refund_finalization_context(uuid),public.finance_v2_owner_finalize_refund(uuid,timestamptz,integer,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_refund_finalization_context(uuid),public.finance_v2_owner_finalize_refund(uuid,timestamptz,integer,integer,text,text) to authenticated;

commit;
