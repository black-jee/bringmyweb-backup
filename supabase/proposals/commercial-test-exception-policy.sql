-- DRAFT: owner-controlled exceptional offers. Do not install independently.
-- Integrate the exception into quote/order/settlement and UI contracts before release.
-- The normal catalogue, normal offer RPC, normal partner rates, legacy earnings
-- and payout minimum remain unchanged. No actual commission is payable by this draft.

create function private.commercial_test_exception_price(p_standard integer,p_discount_bps integer)
returns integer language plpgsql immutable set search_path='' as $$
begin
 if p_standard is null or p_standard<50000 or p_standard>10000000
 or p_discount_bps is null or p_discount_bps<1 or p_discount_bps>9000 then
   raise exception 'exception_discount_out_of_range' using errcode='22023';
 end if;
 -- Round final amount UP to a whole paise: never exceed the requested discount.
 return ceil(p_standard::numeric*(10000-p_discount_bps)/10000)::integer;
end $$;
revoke all on function private.commercial_test_exception_price(integer,integer) from public,anon,authenticated,service_role;

create table private.commercial_test_exception_offers(
 id uuid primary key default gen_random_uuid(),
 customer_id uuid not null,
 package_id text not null,
 days integer not null check(days in (90,365)),
 revision integer not null check(revision>0),
 standard_minor integer not null check(standard_minor between 50000 and 10000000),
 discount_bps integer not null check(discount_bps between 1 and 9000),
 final_minor integer not null check(final_minor>=5000 and final_minor<standard_minor),
 reason text not null check(length(btrim(reason)) between 8 and 500),
 created_by uuid not null,
 created_at timestamptz not null,
 expires_at timestamptz,
 check(expires_at is null or (isfinite(expires_at) and expires_at>created_at)),
 check(final_minor=private.commercial_test_exception_price(standard_minor,discount_bps))
);
create table private.commercial_test_exception_rates(
 id uuid primary key default gen_random_uuid(),
 affiliate_id uuid not null,
 rate_bps integer not null check(rate_bps between 3001 and 5000),
 reason text not null check(length(btrim(reason)) between 8 and 500),
 created_by uuid not null,
 starts_at timestamptz not null,
 ends_at timestamptz,
 check(ends_at is null or (isfinite(ends_at) and ends_at>starts_at))
);
create table private.commercial_test_exception_revocations(
 kind text not null check(kind in ('offer','rate')),
 exception_id uuid not null,
 revoked_by uuid not null,
 revoked_at timestamptz not null,
 reason text not null check(length(btrim(reason)) between 8 and 500),
 primary key(kind,exception_id)
);
alter table private.commercial_test_exception_offers enable row level security;
alter table private.commercial_test_exception_rates enable row level security;
alter table private.commercial_test_exception_revocations enable row level security;
revoke all on private.commercial_test_exception_offers,private.commercial_test_exception_rates,private.commercial_test_exception_revocations from public,anon,authenticated,service_role;
create trigger commercial_exception_offer_immutable before update or delete on private.commercial_test_exception_offers
 for each row execute function private.commercial_test_immutable_evidence();
create trigger commercial_exception_rate_immutable before update or delete on private.commercial_test_exception_rates
 for each row execute function private.commercial_test_immutable_evidence();
create trigger commercial_exception_revocation_immutable before update or delete on private.commercial_test_exception_revocations
 for each row execute function private.commercial_test_immutable_evidence();

create function private.commercial_test_require_exception_owner()
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or (auth.jwt()->>'aal') is distinct from 'aal2'
 or not coalesce(private.is_platform_owner_aal2(),false)
 or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'commercial_exception_owner_required' using errcode='42501';
 end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_exception_requires_read_committed' using errcode='40001'; end if;
 return actor;
end $$;
revoke all on function private.commercial_test_require_exception_owner() from public,anon,authenticated,service_role;

-- Private draft commands: no public grants until the checkout integration is verified.
create function private.commercial_test_create_exception_offer(p_customer uuid,p_package text,p_days int,p_revision int,p_discount_bps int,p_expiry timestamptz,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); price private.commercial_price_revisions%rowtype; now_at timestamptz; result uuid;
begin
 if p_customer is null or p_customer=actor or p_package is null or p_days not in (90,365) or p_revision is null then raise exception 'exception_offer_identity_invalid'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_customer::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||p_package||':'||p_days,0));
 if not exists(select 1 from auth.users u where u.id=p_customer and u.email_confirmed_at is not null
  and (u.banned_until is null or u.banned_until<=clock_timestamp())
  and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true')
  or exists(select 1 from private.account_deletion_jobs j where j.user_id=p_customer)
 then raise exception 'exception_customer_unavailable'; end if;
 select * into strict price from private.commercial_price_revisions where package_id=p_package and days=p_days order by revision desc limit 1 for share;
 if price.revision<>p_revision then raise exception 'exception_catalog_changed'; end if;
 now_at:=clock_timestamp();
 if p_expiry is not null and (not isfinite(p_expiry) or p_expiry<=now_at) then raise exception 'exception_offer_expiry_invalid'; end if;
 if p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'exception_reason_required'; end if;
 if exists(select 1 from private.commercial_test_exception_offers o where o.customer_id=p_customer and o.package_id=p_package and o.days=p_days and (o.expires_at is null or o.expires_at>now_at)
  and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='offer' and r.exception_id=o.id)) then raise exception 'exception_offer_already_exists'; end if;
 insert into private.commercial_test_exception_offers(customer_id,package_id,days,revision,standard_minor,discount_bps,final_minor,reason,created_by,created_at,expires_at)
 values(p_customer,p_package,p_days,p_revision,price.standard_minor,p_discount_bps,private.commercial_test_exception_price(price.standard_minor,p_discount_bps),btrim(p_reason),actor,now_at,p_expiry)
 returning id into result;
 return result;
end $$;
revoke all on function private.commercial_test_create_exception_offer(uuid,text,int,int,int,timestamptz,text) from public,anon,authenticated,service_role;

create function private.commercial_test_create_exception_rate(p_affiliate uuid,p_rate_bps int,p_expiry timestamptz,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); now_at timestamptz; result uuid;
begin
 perform private.bmw_affiliate_require_operator();
 if p_affiliate is null or p_rate_bps is null or p_rate_bps not between 3001 and 5000 then raise exception 'exception_rate_out_of_range'; end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-exception-rate:'||p_affiliate::text,0));
 if not exists(select 1 from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id
  where a.id=p_affiliate and a.status='active' and a.owner_user_id<>actor
  and (u.banned_until is null or u.banned_until<=clock_timestamp())
  and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
  and not exists(select 1 from private.account_deletion_jobs j where j.user_id=a.owner_user_id))
 then raise exception 'exception_affiliate_unavailable'; end if;
 now_at:=clock_timestamp();
 if p_expiry is not null and (not isfinite(p_expiry) or p_expiry<=now_at) then raise exception 'exception_rate_expiry_invalid'; end if;
 if p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'exception_reason_required'; end if;
 if exists(select 1 from private.commercial_test_exception_rates e where e.affiliate_id=p_affiliate and (e.ends_at is null or e.ends_at>now_at)
   and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='rate' and r.exception_id=e.id)) then raise exception 'exception_rate_already_exists'; end if;
 insert into private.commercial_test_exception_rates(affiliate_id,rate_bps,reason,created_by,starts_at,ends_at)
 values(p_affiliate,p_rate_bps,btrim(p_reason),actor,now_at,p_expiry) returning id into result;
 return result;
end $$;
revoke all on function private.commercial_test_create_exception_rate(uuid,int,timestamptz,text) from public,anon,authenticated,service_role;

-- Future commercial checkout must freeze the selected exception ID and rate. Do
-- NOT replace the existing normal/legacy rate function with this special lookup.
create function private.commercial_test_exception_rate_at(p_affiliate uuid,p_at timestamptz)
returns table(exception_id uuid,rate_bps integer)
language sql stable set search_path='' as $$
 select e.id,e.rate_bps from private.commercial_test_exception_rates e
 where e.affiliate_id=p_affiliate and e.starts_at<=p_at and (e.ends_at is null or p_at<e.ends_at)
 and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='rate' and r.exception_id=e.id and r.revoked_at<=p_at)
 order by e.starts_at desc,e.id desc limit 1
$$;
revoke all on function private.commercial_test_exception_rate_at(uuid,timestamptz) from public,anon,authenticated,service_role;

create function private.commercial_test_revoke_exception(p_kind text,p_id uuid,p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); target uuid;
begin
 if p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'exception_reason_required'; end if;
 if p_kind='offer' then
   select customer_id into strict target from private.commercial_test_exception_offers where id=p_id;
   perform pg_advisory_xact_lock(hashtextextended(target::text,0));
 elsif p_kind='rate' then
   perform private.bmw_affiliate_require_operator();
   select affiliate_id into strict target from private.commercial_test_exception_rates where id=p_id;
   perform pg_advisory_xact_lock(hashtextextended('commercial-exception-rate:'||target::text,0));
 else raise exception 'exception_kind_invalid'; end if;
 insert into private.commercial_test_exception_revocations(kind,exception_id,revoked_by,revoked_at,reason)
 values(p_kind,p_id,actor,clock_timestamp(),btrim(p_reason)) on conflict(kind,exception_id) do nothing;
 return found;
end $$;
revoke all on function private.commercial_test_revoke_exception(text,uuid,text) from public,anon,authenticated,service_role;
