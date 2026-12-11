-- Testing001 purchase policy enforcement. Installed only with the consolidated candidate.
begin;
create trigger finance_v2_refund_policy_immutable before update or delete on private.finance_v2_refund_policy_acceptances for each row execute function private.finance_v2_refund_commission_immutable();
create function private.finance_v2_guard_order_refund_policy() returns trigger language plpgsql security definer set search_path='' as $f$
begin
 if new.payment_mode='test' then
  perform 1 from private.finance_v2_refund_release where singleton for share;
  if exists(select 1 from private.finance_v2_refund_release where singleton and policy_ready) and not exists(select 1 from private.finance_v2_refund_policy_acceptances a where a.account_id=new.account_id and a.request_key=new.request_id and (a.draft_id,a.plan_id,a.plan_revision,a.draft_revision,a.amount_minor)=(new.draft_id,new.plan_id,new.plan_revision,new.draft_revision,new.amount_minor)) then raise exception 'refund_policy_acceptance_required';end if;
 end if;
 return new;
end $f$;
create trigger finance_v2_guard_order_refund_policy before insert on private.finance_v2_orders for each row execute function private.finance_v2_guard_order_refund_policy();
revoke all on function private.finance_v2_guard_order_refund_policy() from public,anon,authenticated,service_role;
create function public.finance_v2_refund_checkout_policy() returns jsonb language plpgsql security definer set search_path='' as $f$
begin
 if auth.uid() is null or not coalesce(private.is_active_account(),false) then raise exception 'refund_sign_in_required';end if;
 return jsonb_build_object('target','Testing001','required',exists(select 1 from private.finance_v2_refund_release where singleton and policy_ready),'version','refund-v1-72h');
end $f$;
create function public.finance_v2_reserve_order_with_refund_policy(p_draft uuid,p_plan uuid,p_revision integer,p_expected_amount_minor integer,p_expected_draft_revision bigint,p_request uuid,p_policy text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare actor uuid:=auth.uid(); v_result jsonb; a private.finance_v2_refund_policy_acceptances%rowtype;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise exception 'refund_sign_in_required';end if;
 if p_policy is distinct from 'refund-v1-72h' or p_request is null or p_draft is null or p_plan is null or p_revision is null or p_expected_amount_minor is null or p_expected_draft_revision is null then raise exception 'refund_policy_acceptance_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform 1 from private.finance_v2_refund_release where singleton for share;
 if not exists(select 1 from private.finance_v2_refund_release where singleton and policy_ready) then raise exception 'refund_policy_not_ready';end if;
 select * into a from private.finance_v2_refund_policy_acceptances where account_id=actor and request_key=p_request;
 if found then
  if (a.draft_id,a.plan_id,a.plan_revision,a.draft_revision,a.amount_minor,a.policy_version) is distinct from (p_draft,p_plan,p_revision,p_expected_draft_revision,p_expected_amount_minor,p_policy) then raise exception 'refund_policy_acceptance_conflict';end if;
 else
  -- Never attach new terms retrospectively to an already existing order.
  if exists(select 1 from private.finance_v2_orders where account_id=actor and request_id=p_request) then raise exception 'refund_policy_historical_order';end if;
  insert into private.finance_v2_refund_policy_acceptances(account_id,request_key,draft_id,plan_id,plan_revision,draft_revision,amount_minor,policy_version)
  values(actor,p_request,p_draft,p_plan,p_revision,p_expected_draft_revision,p_expected_amount_minor,p_policy);
 end if;
 v_result:=public.finance_v2_reserve_order(p_draft,p_plan,p_revision,p_expected_amount_minor,p_expected_draft_revision,p_request);
 if not exists(select 1 from private.finance_v2_orders o where o.account_id=actor and o.request_id=p_request and o.payment_mode='test' and (o.draft_id,o.plan_id,o.plan_revision,o.draft_revision,o.amount_minor)=(p_draft,p_plan,p_revision,p_expected_draft_revision,p_expected_amount_minor)) then raise exception 'refund_policy_order_unconfirmed';end if;
 return v_result;
end $f$;
revoke all on function public.finance_v2_refund_checkout_policy(),public.finance_v2_reserve_order_with_refund_policy(uuid,uuid,integer,integer,bigint,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_refund_checkout_policy(),public.finance_v2_reserve_order_with_refund_policy(uuid,uuid,integer,integer,bigint,uuid,text) to authenticated;
commit;
