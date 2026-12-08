-- Closed candidate. This routine records independently verified transfer evidence.
-- It does not initiate a transfer or authenticate a provider response.
begin;
create function private.bmw_affiliate_record_verified_transfer(p_payout_id uuid,p_destination_id uuid,p_bank_reference text,p_amount_minor bigint,p_digest text,p_transferred_at timestamptz)
returns boolean language plpgsql security definer set search_path='' as $fn$
declare v_payout private.bmw_affiliate_payouts%rowtype;v_existing private.bmw_affiliate_transfer_evidence%rowtype;
begin
 if p_payout_id is null or p_destination_id is null or p_bank_reference is null or p_bank_reference !~ '^[A-Za-z0-9_-]{8,128}$' or p_amount_minor is null or p_amount_minor<50000 or p_digest is null or p_digest !~ '^[a-f0-9]{64}$' or p_transferred_at is null or p_transferred_at>pg_catalog.now() then raise exception 'affiliate_transfer_invalid' using errcode='22023';end if;
 select * into v_payout from private.bmw_affiliate_payouts where id=p_payout_id;
 if not found then return false;end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-affiliate:'||v_payout.affiliate_id::text,0));
 select * into v_payout from private.bmw_affiliate_payouts where id=p_payout_id for update;
 if v_payout.status not in ('reviewing','paid') or v_payout.amount_minor is distinct from p_amount_minor or p_transferred_at<v_payout.requested_at or not exists(select 1 from private.bmw_affiliate_payout_destinations d where d.payout_id=p_payout_id and d.destination_id=p_destination_id and d.affiliate_id=v_payout.affiliate_id and d.bound_at<=p_transferred_at and exists(select 1 from private.bmw_affiliate_verified_destinations v where v.id=d.destination_id and v.verification_source='provider')) then raise exception 'affiliate_transfer_mismatch' using errcode='23514';end if;
 select * into v_existing from private.bmw_affiliate_transfer_evidence where payout_id=p_payout_id;
 if found then
 if v_existing.destination_id is distinct from p_destination_id or v_existing.bank_reference is distinct from p_bank_reference or v_existing.amount_minor is distinct from p_amount_minor or v_existing.evidence_sha256 is distinct from p_digest or v_existing.transferred_at is distinct from p_transferred_at then raise exception 'affiliate_transfer_evidence_conflict' using errcode='23514';end if;
 return true;
 end if;
 if v_payout.status<>'reviewing' then raise exception 'affiliate_paid_evidence_missing' using errcode='23514';end if;
 insert into private.bmw_affiliate_transfer_evidence(payout_id,bank_reference,amount_minor,currency,destination_verified,destination_id,evidence_sha256,transferred_at,verified_at)
 values(p_payout_id,p_bank_reference,p_amount_minor,'INR',true,p_destination_id,p_digest,p_transferred_at,pg_catalog.now());
 return true;
end $fn$;
revoke all on function private.bmw_affiliate_record_verified_transfer(uuid,uuid,text,bigint,text,timestamptz) from public,anon,authenticated,service_role;
commit;
