-- Closed candidate: only independently verified provider evidence may be passed.
-- This function cannot establish UPI ownership itself. No public API or grants.
begin;
create function private.bmw_affiliate_record_verified_destination(p_affiliate_id uuid,p_reference text,p_masked_label text,p_digest text,p_verified_at timestamptz)
returns uuid language plpgsql security definer set search_path='' as $fn$
declare v_existing private.bmw_affiliate_verified_destinations%rowtype;v_id uuid;
begin
 if p_affiliate_id is null or p_reference is null or p_reference !~ '^[A-Za-z0-9_-]{8,160}$'
 or p_masked_label is null or p_masked_label !~ '^\*{3,12}@[A-Za-z0-9._-]{2,40}$'
 or p_digest is null or p_digest !~ '^[a-f0-9]{64}$'
 or p_verified_at is null or p_verified_at>pg_catalog.now() then raise exception 'affiliate_destination_evidence_invalid' using errcode='22023';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-affiliate:'||p_affiliate_id::text,0));
 perform 1 from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id where a.id=p_affiliate_id and a.status='active' and (u.banned_until is null or u.banned_until<=pg_catalog.now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs d where d.user_id=u.id);
 if not found then raise exception 'affiliate_destination_account_unavailable' using errcode='42501';end if;
 select * into v_existing from private.bmw_affiliate_verified_destinations where provider_reference=p_reference;
 if found then
 if v_existing.affiliate_id is distinct from p_affiliate_id or v_existing.masked_label is distinct from p_masked_label or v_existing.verification_sha256 is distinct from p_digest or v_existing.verified_at is distinct from p_verified_at or v_existing.revoked_at is not null then raise exception 'affiliate_destination_evidence_conflict' using errcode='23514';end if;
 return v_existing.id;
 end if;
 if exists(select 1 from private.bmw_affiliate_payouts where affiliate_id=p_affiliate_id and status in ('requested','reviewing')) then raise exception 'affiliate_destination_open_payout' using errcode='23514';end if;
 update private.bmw_affiliate_verified_destinations set revoked_at=pg_catalog.now() where affiliate_id=p_affiliate_id and revoked_at is null;
 insert into private.bmw_affiliate_verified_destinations(affiliate_id,provider_reference,masked_label,verification_sha256,verified_at) values(p_affiliate_id,p_reference,p_masked_label,p_digest,p_verified_at) returning id into v_id;
 return v_id;
end $fn$;
revoke all on function private.bmw_affiliate_record_verified_destination(uuid,text,text,text,timestamptz) from public,anon,authenticated,service_role;
commit;
