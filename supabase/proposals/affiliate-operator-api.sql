-- PROPOSAL ONLY. No grants or activation.
begin;
create function public.bmw_affiliate_owner_applications(p_limit integer default 50,p_before timestamptz default null,p_before_id uuid default null)
returns table(affiliate_id uuid,affiliate_status text,created_at timestamptz)
language sql security definer set search_path='' as $fn$
 select * from private.bmw_affiliate_owner_applications(p_limit,p_before,p_before_id);
$fn$;
create function public.bmw_affiliate_owner_queue(p_status text default null,p_limit integer default 50,p_before timestamptz default null,p_before_id uuid default null)
returns table(payout_id uuid,affiliate_id uuid,amount_minor bigint,payout_status text,requested_at timestamptz,has_adjustment boolean,has_recovery_debt boolean)
language sql security definer set search_path='' as $fn$
 select * from private.bmw_affiliate_owner_queue(p_status,p_limit,p_before,p_before_id);
$fn$;
create function public.bmw_affiliate_transition_account(p_id uuid,p_expected text,p_next text,p_reason text)
returns text language sql security definer set search_path='' as $fn$
 select private.bmw_affiliate_transition_account(p_id,p_expected,p_next,p_reason);
$fn$;
revoke all on function public.bmw_affiliate_owner_applications(integer,timestamptz,uuid),public.bmw_affiliate_owner_queue(text,integer,timestamptz,uuid),public.bmw_affiliate_transition_account(uuid,text,text,text) from public,anon,authenticated,service_role;
-- Every operation delegates to an existing AAL2/active-account/operator gate.
-- No settlement or transfer endpoint exposed.
commit;
