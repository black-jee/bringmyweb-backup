-- Manual UPI lane; not independent provider verification. Closed by default.
begin;
alter table private.bmw_affiliate_program_settings add column manual_payout_enabled boolean not null default false;
create table private.bmw_affiliate_manual_destinations (
 id uuid primary key default gen_random_uuid(),
 affiliate_id uuid not null references private.bmw_affiliates(id),
 vpa text not null check(vpa ~ '^[a-z0-9._-]{2,80}@[a-z0-9._-]{2,40}$'),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 submitted_at timestamptz not null default now(),
 reviewed_by uuid,reviewed_at timestamptz,destination_id uuid unique references private.bmw_affiliate_verified_destinations(id),
 check((status='pending' and reviewed_by is null and reviewed_at is null and destination_id is null) or (status='rejected' and reviewed_by is not null and reviewed_at is not null and destination_id is null) or (status='approved' and reviewed_by is not null and reviewed_at is not null and destination_id is not null))
);
create unique index bmw_affiliate_manual_pending_once on private.bmw_affiliate_manual_destinations(affiliate_id) where status='pending';
create table private.bmw_affiliate_manual_authorizations (
 payout_id uuid primary key references private.bmw_affiliate_payouts(id),
 destination_id uuid not null references private.bmw_affiliate_verified_destinations(id),
 owner_id uuid not null, authorized_at timestamptz not null default now()
);
create table private.bmw_affiliate_manual_transfers (
 payout_id uuid primary key references private.bmw_affiliate_manual_authorizations(payout_id),
 destination_id uuid not null references private.bmw_affiliate_verified_destinations(id),
 bank_reference text not null unique check(bank_reference ~ '^[A-Z0-9_-]{8,128}$'),
 amount_minor bigint not null check(amount_minor>=50000),
 transferred_at timestamptz not null,recorded_at timestamptz not null default now(),
 recorded_by uuid not null,check(recorded_at>=transferred_at)
);
alter table private.bmw_affiliate_manual_destinations enable row level security;
alter table private.bmw_affiliate_manual_authorizations enable row level security;
alter table private.bmw_affiliate_manual_transfers enable row level security;
revoke all on private.bmw_affiliate_manual_destinations,private.bmw_affiliate_manual_authorizations,private.bmw_affiliate_manual_transfers from public,anon,authenticated,service_role;
create function private.bmw_affiliate_require_manual()
returns void language plpgsql security definer set search_path='' as $fn$
begin
 perform 1 from private.bmw_affiliate_program_settings where singleton and enabled and manual_payout_enabled for share;
 if not found then raise exception 'affiliate_manual_payout_disabled' using errcode='42501';end if;
end $fn$;
create function public.bmw_affiliate_submit_manual_destination(p_vpa text,p_consent boolean)
returns uuid language plpgsql security definer set search_path='' as $fn$
declare a uuid; v text:=lower(btrim(p_vpa)); r uuid;
begin
 perform private.bmw_affiliate_require_manual();
 if not coalesce(private.is_active_account_for_write(),false) then raise exception 'affiliate_account_unavailable' using errcode='42501';end if;
 if p_consent is distinct from true or v is null or v !~ '^[a-z0-9._-]{2,80}@[a-z0-9._-]{2,40}$' then raise exception 'affiliate_upi_invalid' using errcode='22023';end if;
 select id into a from private.bmw_affiliates where owner_user_id=auth.uid() and status='active';
 if a is null then raise exception 'affiliate_account_unavailable' using errcode='42501';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-affiliate:'||a::text,0));
 if not exists(select 1 from private.bmw_affiliates where id=a and status='active') then raise exception 'affiliate_account_unavailable' using errcode='42501';end if;
 if exists(select 1 from private.bmw_affiliate_payouts where affiliate_id=a and status in ('requested','reviewing')) then raise exception 'affiliate_destination_open_payout' using errcode='23514';end if;
 select id into r from private.bmw_affiliate_manual_destinations where affiliate_id=a and status='pending' and vpa=v;
 if r is not null then return r;end if;
 if exists(select 1 from private.bmw_affiliate_manual_destinations where affiliate_id=a and status='pending') then raise exception 'affiliate_destination_review_pending' using errcode='23514';end if;
 update private.bmw_affiliate_verified_destinations set revoked_at=pg_catalog.now() where affiliate_id=a and revoked_at is null;
 insert into private.bmw_affiliate_manual_destinations(affiliate_id,vpa) values(a,v) returning id into r;
 return r;
end $fn$;
create function public.bmw_affiliate_manual_destination_status()
returns text language plpgsql security definer set search_path='' as $fn$
declare v_status text;
begin
 perform private.bmw_affiliate_require_manual();
 if not coalesce(private.is_active_account(),false) then return null;end if;
 select d.status into v_status from private.bmw_affiliate_manual_destinations d join private.bmw_affiliates a on a.id=d.affiliate_id where a.owner_user_id=auth.uid() and a.status='active' order by d.submitted_at desc,d.id desc limit 1;
 return v_status;
end $fn$;
create function public.bmw_affiliate_owner_manual_destinations(p_limit integer default 25)
returns table(request_id uuid,affiliate_id uuid,vpa text,submitted_at timestamptz)
language plpgsql security definer set search_path='' as $fn$
begin
 perform private.bmw_affiliate_require_operator();perform private.bmw_affiliate_require_manual();
 if p_limit is null or p_limit not between 1 and 50 then raise exception 'affiliate_queue_filter_invalid' using errcode='22023';end if;
 return query select d.id,d.affiliate_id,d.vpa,d.submitted_at from private.bmw_affiliate_manual_destinations d where d.status='pending' order by d.submitted_at,d.id limit p_limit;
end $fn$;
create function public.bmw_affiliate_owner_review_manual_destination(p_id uuid,p_approve boolean,p_checked boolean)
returns text language plpgsql security definer set search_path='' as $fn$
declare d private.bmw_affiliate_manual_destinations%rowtype; dest uuid; stamp timestamptz:=pg_catalog.now();
begin
 perform private.bmw_affiliate_require_operator();perform private.bmw_affiliate_require_manual();
 if p_approve is null or (p_approve and p_checked is distinct from true) then raise exception 'affiliate_manual_check_required' using errcode='22023';end if;
 select * into d from private.bmw_affiliate_manual_destinations where id=p_id;
 if not found then raise exception 'affiliate_destination_missing' using errcode='P0002';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-affiliate:'||d.affiliate_id::text,0));
 select * into d from private.bmw_affiliate_manual_destinations where id=p_id for update;
 if d.status<>'pending' then raise exception 'affiliate_destination_state_changed' using errcode='40001';end if;
 if p_approve then
 if not exists(select 1 from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id where a.id=d.affiliate_id and a.status='active' and (u.banned_until is null or u.banned_until<=pg_catalog.now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)) or exists(select 1 from private.bmw_affiliate_payouts where affiliate_id=d.affiliate_id and status in ('requested','reviewing')) then raise exception 'affiliate_destination_unavailable' using errcode='23514';end if;
 if exists(select 1 from private.bmw_affiliate_manual_destinations m join private.bmw_affiliate_verified_destinations v on v.id=m.destination_id where m.vpa=d.vpa and m.affiliate_id<>d.affiliate_id and v.revoked_at is null) then raise exception 'affiliate_destination_already_used' using errcode='23514';end if;
 -- Serialize the same VPA across different affiliates to avoid concurrent reuse.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-manual-vpa:'||d.vpa,0));
 if exists(select 1 from private.bmw_affiliate_manual_destinations m join private.bmw_affiliate_verified_destinations v on v.id=m.destination_id where m.vpa=d.vpa and m.affiliate_id<>d.affiliate_id and v.revoked_at is null) then raise exception 'affiliate_destination_already_used' using errcode='23514';end if;
 update private.bmw_affiliate_verified_destinations set revoked_at=stamp where affiliate_id=d.affiliate_id and revoked_at is null;
 insert into private.bmw_affiliate_verified_destinations(affiliate_id,verification_source,provider_reference,masked_label,verification_sha256,verified_at)
 values(d.affiliate_id,'owner_manual','manual-'||d.id::text,'***@'||split_part(d.vpa,'@',2),encode(sha256(convert_to('owner_manual:'||d.id::text||':'||auth.uid()::text||':'||stamp::text,'UTF8')),'hex'),stamp) returning id into dest;
 end if;
 update private.bmw_affiliate_manual_destinations set status=case when p_approve then 'approved' else 'rejected' end,reviewed_by=auth.uid(),reviewed_at=stamp,destination_id=dest where id=p_id;
 return case when p_approve then 'approved' else 'rejected' end;
end $fn$;
create function public.bmw_affiliate_owner_prepare_manual_transfer(p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare p private.bmw_affiliate_payouts%rowtype; d record; existed boolean;
begin
 perform private.bmw_affiliate_require_operator();perform private.bmw_affiliate_require_manual();
 select * into p from private.bmw_affiliate_payouts where id=p_id;
 if not found then raise exception 'affiliate_payout_missing' using errcode='P0002';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-affiliate:'||p.affiliate_id::text,0));
 select * into p from private.bmw_affiliate_payouts where id=p_id for update;
 if p.status<>'reviewing' or not exists(select 1 from private.bmw_affiliate_program_settings where singleton and withdrawals_enabled) or not exists(select 1 from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id where a.id=p.affiliate_id and a.status='active' and (u.banned_until is null or u.banned_until<=pg_catalog.now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)) or exists(select 1 from private.bmw_affiliate_recovery_debts r join private.bmw_affiliate_commissions c on c.id=r.commission_id where c.affiliate_id=p.affiliate_id) or exists(select 1 from private.bmw_affiliate_payout_items i join private.bmw_affiliate_commissions c on c.id=i.commission_id where i.payout_id=p_id and (not exists(select 1 from private.bmw_affiliate_payment_clearance k where k.commission_id=c.id and k.provider_payment_id=c.provider_payment_id and k.clear and k.checked_at between pg_catalog.now()-interval '15 minutes' and pg_catalog.now()) or exists(select 1 from private.bmw_affiliate_payment_adjustments a where a.commission_id=c.id) or exists(select 1 from private.site_live_payment_refund_reviews r where r.publishing_order_id=c.publishing_order_id and r.status<>'declined'))) then raise exception 'affiliate_manual_clearance_required' using errcode='23514';end if;
 perform private.bmw_affiliate_assert_payout_integrity(p_id);
 select v.id,m.vpa into d from private.bmw_affiliate_payout_destinations b join private.bmw_affiliate_verified_destinations v on v.id=b.destination_id and v.affiliate_id=b.affiliate_id join private.bmw_affiliate_manual_destinations m on m.destination_id=v.id and m.affiliate_id=v.affiliate_id where b.payout_id=p_id and v.verification_source='owner_manual' and v.revoked_at is null and m.status='approved';
 if not found then raise exception 'affiliate_manual_destination_required' using errcode='23514';end if;
 select exists(select 1 from private.bmw_affiliate_manual_authorizations where payout_id=p_id) into existed;
 insert into private.bmw_affiliate_manual_authorizations(payout_id,destination_id,owner_id) values(p_id,d.id,auth.uid()) on conflict(payout_id) do nothing;
 return jsonb_build_object('vpa',d.vpa,'amount_minor',p.amount_minor,'already_prepared',existed);
end $fn$;
create function public.bmw_affiliate_owner_confirm_manual_transfer(p_id uuid,p_reference text,p_amount_minor bigint,p_transferred_at timestamptz,p_confirmed boolean)
returns boolean language plpgsql security definer set search_path='' as $fn$
declare p private.bmw_affiliate_payouts%rowtype; a private.bmw_affiliate_manual_authorizations%rowtype; t private.bmw_affiliate_manual_transfers%rowtype; ref text:=upper(btrim(p_reference)); adj uuid;
begin
 perform private.bmw_affiliate_require_operator();perform private.bmw_affiliate_require_manual();
 if p_confirmed is distinct from true or ref is null or ref !~ '^[A-Z0-9_-]{8,128}$' or p_amount_minor is null or p_transferred_at is null or p_transferred_at>pg_catalog.now() then raise exception 'affiliate_manual_transfer_invalid' using errcode='22023';end if;
 select * into p from private.bmw_affiliate_payouts where id=p_id;
 if not found then return false;end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-affiliate:'||p.affiliate_id::text,0));
 select * into p from private.bmw_affiliate_payouts where id=p_id for update;
 select * into a from private.bmw_affiliate_manual_authorizations where payout_id=p_id;
 if not found or p.amount_minor is distinct from p_amount_minor or p_transferred_at<a.authorized_at or not exists(select 1 from private.bmw_affiliate_payout_destinations b join private.bmw_affiliate_verified_destinations v on v.id=b.destination_id where b.payout_id=p_id and b.destination_id=a.destination_id and v.verification_source='owner_manual') then raise exception 'affiliate_manual_transfer_mismatch' using errcode='23514';end if;
 select * into t from private.bmw_affiliate_manual_transfers where payout_id=p_id;
 if found then
 if p.status='paid' and t.bank_reference=ref and t.amount_minor=p_amount_minor and t.transferred_at=p_transferred_at then return true;end if;
 raise exception 'affiliate_manual_evidence_conflict' using errcode='23514';end if;
 if p.status<>'reviewing' then raise exception 'affiliate_payout_not_reviewing' using errcode='23514';end if;
 -- Do not pretend a manual attestation is independently verified evidence.
 -- Record completed transfers even if a later refund occurred; debt reconciliation follows.
 perform private.bmw_affiliate_assert_payout_integrity(p_id);
 insert into private.bmw_affiliate_manual_transfers(payout_id,destination_id,bank_reference,amount_minor,transferred_at,recorded_by) values(p_id,a.destination_id,ref,p_amount_minor,p_transferred_at,auth.uid());
 update private.bmw_affiliate_commissions c set status='paid' from private.bmw_affiliate_payout_items i where i.payout_id=p_id and i.commission_id=c.id;
 update private.bmw_affiliate_payouts set status='paid',paid_at=p_transferred_at,bank_reference=ref where id=p_id;
 insert into private.bmw_affiliate_payout_events(payout_id,actor_user_id,previous_status,next_status) values(p_id,auth.uid(),'reviewing','paid');
 for adj in select x.id from private.bmw_affiliate_payment_adjustments x join private.bmw_affiliate_payout_items i on i.commission_id=x.commission_id where i.payout_id=p_id loop perform private.bmw_affiliate_apply_recorded_adjustment(adj);end loop;
 perform private.bmw_affiliate_assert_payout_integrity(p_id);
 return true;
end $fn$;
revoke all on function private.bmw_affiliate_require_manual(),public.bmw_affiliate_submit_manual_destination(text,boolean),public.bmw_affiliate_manual_destination_status(),public.bmw_affiliate_owner_manual_destinations(integer),public.bmw_affiliate_owner_review_manual_destination(uuid,boolean,boolean),public.bmw_affiliate_owner_prepare_manual_transfer(uuid),public.bmw_affiliate_owner_confirm_manual_transfer(uuid,text,bigint,timestamptz,boolean) from public,anon,authenticated,service_role;
commit;
