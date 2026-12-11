-- Testing001 only. Read-only release discovery; never enables or authorizes payouts.
begin;
create function public.finance_v2_withdrawal_capability()
returns jsonb language plpgsql stable security definer set search_path='' as $f$
declare mode text;
begin
 if auth.uid() is null or not coalesce(private.is_active_account(),false) then raise exception 'refund_sign_in_required' using errcode='42501';end if;
 if not exists(select 1 from private.finance_v2_refund_release where singleton and target='Testing001') then
  mode:='paused';
 elsif private.finance_v2_refund_release_ready() then
  mode:='net';
 elsif exists(select 1 from private.finance_v2_refund_release where singleton and (enabled or withdrawal_cutover_ready))
 or exists(select 1 from private.finance_v2_refund_requests)
 or exists(select 1 from private.finance_v2_net_withdrawal_receipts) then
  mode:='paused';
 else
  mode:='legacy';
 end if;
 return jsonb_build_object('target','Testing001','mode','test','withdrawal_mode',mode,'payable',false);
end $f$;
revoke all on function public.finance_v2_withdrawal_capability() from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_withdrawal_capability() to authenticated;
commit;
