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

commit;
