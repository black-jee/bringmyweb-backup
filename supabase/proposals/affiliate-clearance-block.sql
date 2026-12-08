-- Private, closed candidate. Negative observations are not proof of clearance.
begin;
-- A durable observation watermark prevents an older positive scan from undoing a newer block.
create table private.bmw_affiliate_clearance_blocks (commission_id uuid primary key references private.bmw_affiliate_commissions(id),blocked_at timestamptz not null);
alter table private.bmw_affiliate_clearance_blocks enable row level security;
revoke all on private.bmw_affiliate_clearance_blocks from public,anon,authenticated,service_role;
create function private.bmw_affiliate_block_payment_clearance(p_payment_id text)
returns boolean language plpgsql security definer set search_path='' as $fn$
declare v_affiliate uuid;v_commission uuid;
begin
 if p_payment_id is null or p_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$' then raise exception 'affiliate_payment_invalid' using errcode='22023';end if;
 select id,affiliate_id into v_commission,v_affiliate from private.bmw_affiliate_commissions where provider_payment_id=p_payment_id and payment_mode='live';
 if not found then return false;end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-affiliate:'||v_affiliate::text,0));
 insert into private.bmw_affiliate_clearance_blocks(commission_id,blocked_at) values(v_commission,pg_catalog.clock_timestamp()) on conflict(commission_id) do update set blocked_at=greatest(private.bmw_affiliate_clearance_blocks.blocked_at,excluded.blocked_at);
 update private.bmw_affiliate_payment_clearance set clear=false where commission_id=v_commission and provider_payment_id=p_payment_id;
 return true;
end $fn$;
revoke all on function private.bmw_affiliate_block_payment_clearance(text) from public,anon,authenticated,service_role;
commit;
