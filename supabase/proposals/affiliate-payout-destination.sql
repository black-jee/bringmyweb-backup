-- PROPOSAL ONLY. No external verification or transfer capability.
begin;
-- Store only a provider-issued opaque destination reference and a masked label.
-- Actual VPA ownership verification must be performed by a trusted provider.
create table private.bmw_affiliate_verified_destinations (
 id uuid primary key default gen_random_uuid(),
 affiliate_id uuid not null references private.bmw_affiliates(id),
 verification_source text not null default 'provider' check(verification_source in ('provider','owner_manual')),
 provider_reference text not null unique check(char_length(provider_reference) between 8 and 160),
 masked_label text not null check(char_length(masked_label) between 3 and 80),
 verification_sha256 text not null check(verification_sha256 ~ '^[a-f0-9]{64}$'),
 verified_at timestamptz not null,
 revoked_at timestamptz check(revoked_at>=verified_at),
 unique(id,affiliate_id)
);
create unique index bmw_affiliate_one_active_destination on private.bmw_affiliate_verified_destinations(affiliate_id) where revoked_at is null;
create table private.bmw_affiliate_payout_destinations (
 payout_id uuid primary key,
 affiliate_id uuid not null,
 destination_id uuid not null,
 bound_at timestamptz not null default now(),
 foreign key(payout_id,affiliate_id) references private.bmw_affiliate_payouts(id,affiliate_id),
 foreign key(destination_id,affiliate_id) references private.bmw_affiliate_verified_destinations(id,affiliate_id)
);
alter table private.bmw_affiliate_verified_destinations enable row level security;
alter table private.bmw_affiliate_payout_destinations enable row level security;
revoke all on private.bmw_affiliate_verified_destinations,private.bmw_affiliate_payout_destinations from public,anon,authenticated,service_role;
create function private.bmw_affiliate_bind_payout_destination(p_payout uuid)
returns uuid language plpgsql security definer set search_path='' as $fn$
declare v_affiliate uuid; v_destination uuid; v_existing uuid;
begin
 perform private.bmw_affiliate_require_operator();
 select affiliate_id into v_affiliate from private.bmw_affiliate_payouts where id=p_payout;
 if v_affiliate is null then raise exception 'affiliate_payout_unavailable' using errcode='23514';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-affiliate:'||v_affiliate::text,0));
 perform 1 from private.bmw_affiliate_payouts where id=p_payout and status in ('requested','reviewing') for update;
 if not found then raise exception 'affiliate_payout_unavailable' using errcode='23514';end if;
 select destination_id into v_existing from private.bmw_affiliate_payout_destinations where payout_id=p_payout;
 if v_existing is not null then
  perform 1 from private.bmw_affiliate_verified_destinations where id=v_existing and revoked_at is null and verified_at<=pg_catalog.now();
  if not found then raise exception 'affiliate_bound_destination_revoked' using errcode='23514';end if;
  return v_existing;
 end if;
 select id into v_destination from private.bmw_affiliate_verified_destinations where affiliate_id=v_affiliate and revoked_at is null and verified_at<=pg_catalog.now() for share;
 if v_destination is null then raise exception 'affiliate_verified_destination_required' using errcode='23514';end if;
 insert into private.bmw_affiliate_payout_destinations(payout_id,affiliate_id,destination_id) values(p_payout,v_affiliate,v_destination);
 return v_destination;
end;
$fn$;
revoke all on function private.bmw_affiliate_bind_payout_destination(uuid) from public,anon,authenticated,service_role;
-- No ingestion, public grant or transfer endpoint. Binding is not yet wired
-- into settlement; all payout release switches must remain disabled.
commit;
