-- PROPOSAL ONLY. Customer API boundary; no execute grants until target validation.
begin;
create function public.bmw_affiliate_register()
returns uuid language sql volatile security definer set search_path='' as $fn$
 select private.bmw_affiliate_register();
$fn$;
create function public.bmw_affiliate_attribute(p_code text)
returns boolean language sql volatile security definer set search_path='' as $fn$
 select private.bmw_affiliate_attribute(p_code);
$fn$;
create function public.bmw_affiliate_dashboard()
returns table(affiliate_status text, referral_code text, referrals bigint, paid_referrals bigint,
 held_minor bigint, approved_minor bigint, paid_minor bigint, reversed_minor bigint, withdrawals_enabled boolean)
language sql stable security definer set search_path='' as $fn$
 select * from private.bmw_affiliate_dashboard();
$fn$;
revoke all on function public.bmw_affiliate_register(),public.bmw_affiliate_attribute(text),public.bmw_affiliate_dashboard() from public,anon,authenticated,service_role;
-- Narrow security-definer wrappers delegate identity and program checks to private helpers.
-- Private schema access and private routine grants are never required for customers.
-- No grants on private helpers or public wrappers until explicit review.
-- Withdrawals and owner operations intentionally omitted.
commit;
