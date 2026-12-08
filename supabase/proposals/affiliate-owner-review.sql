-- PROPOSAL ONLY; do not install or expose before integration tests.
begin;
alter table private.bmw_affiliate_program_settings add column operator_enabled boolean not null default false;
create or replace function private.bmw_affiliate_require_operator()
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or (auth.jwt()->>'aal') is distinct from 'aal2' or not coalesce(private.is_platform_owner_aal2(),false) or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'affiliate_owner_access_required' using errcode='42501';
 end if;
 perform 1 from private.bmw_affiliate_program_settings where singleton and enabled and operator_enabled for share;
 if not found then raise exception 'affiliate_operator_disabled' using errcode='42501'; end if;
end;
$$;
create function private.bmw_affiliate_owner_queue(p_status text default null,p_limit integer default 50,p_before timestamptz default null,p_before_id uuid default null)
returns table(payout_id uuid,affiliate_id uuid,amount_minor bigint,payout_status text,requested_at timestamptz,has_adjustment boolean,has_recovery_debt boolean)
language plpgsql security definer set search_path='' as $$
begin
 perform private.bmw_affiliate_require_operator();
 if p_limit is null or p_limit not between 1 and 100 or
  (p_status is not null and p_status not in ('requested','reviewing','paid','rejected','cancelled')) or
  ((p_before is null)<>(p_before_id is null)) then raise exception 'affiliate_queue_filter_invalid' using errcode='22023'; end if;
 return query select p.id,p.affiliate_id,p.amount_minor,p.status,p.requested_at,
 exists(select 1 from private.bmw_affiliate_payout_items i join private.bmw_affiliate_payment_adjustments a on a.commission_id=i.commission_id where i.payout_id=p.id),
 exists(select 1 from private.bmw_affiliate_recovery_debts d join private.bmw_affiliate_commissions c on c.id=d.commission_id where c.affiliate_id=p.affiliate_id)
 from private.bmw_affiliate_payouts p
 where (p_status is null or p.status=p_status) and (p_before is null or (p.requested_at,p.id)<(p_before,p_before_id))
 order by p.requested_at desc,p.id desc limit p_limit;
end;
$$;
create function private.bmw_affiliate_owner_applications(p_limit integer default 50,p_before timestamptz default null,p_before_id uuid default null)
returns table(affiliate_id uuid,affiliate_status text,created_at timestamptz)
language plpgsql security definer set search_path='' as $$
begin
 perform private.bmw_affiliate_require_operator();
 if p_limit is null or p_limit not between 1 and 100 or ((p_before is null)<>(p_before_id is null)) then raise exception 'affiliate_queue_filter_invalid' using errcode='22023'; end if;
 return query select a.id,a.status,a.created_at from private.bmw_affiliates a
 where a.status='pending' and (p_before is null or (a.created_at,a.id)<(p_before,p_before_id))
 order by a.created_at desc,a.id desc limit p_limit;
end;
$$;
revoke all on function private.bmw_affiliate_require_operator(),private.bmw_affiliate_owner_queue(text,integer,timestamptz,uuid),private.bmw_affiliate_owner_applications(integer,timestamptz,uuid) from public,anon,authenticated,service_role;
-- Read-only queue. No settlement or approval endpoints. AAL2 helper must be
-- verified on actual target; do not fall back to password-only owner authorization.
commit;
