-- Closed proposal: all actions delegate to existing AAL2 owner checks.
-- No transfer initiation or unverified receipt submission endpoint.
begin;
create function public.bmw_affiliate_owner_review_payout(p_id uuid,p_expected text,p_next text)
returns text language sql volatile security definer set search_path='' as $fn$
 select private.bmw_affiliate_review_payout(p_id,p_expected,p_next);
$fn$;
create function public.bmw_affiliate_owner_settle_payout(p_id uuid)
returns boolean language sql volatile security definer set search_path='' as $fn$
 select private.bmw_affiliate_settle_recorded_transfer(p_id);
$fn$;
revoke all on function public.bmw_affiliate_owner_review_payout(uuid,text,text),public.bmw_affiliate_owner_settle_payout(uuid) from public,anon,authenticated,service_role;
commit;
