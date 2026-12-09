-- Growth Studio owner control surface, Testing001 only, installed LAST.
-- Default closed: no owner commands available until actual publishing, checkout and
-- exceptional pricing integration have passed end-to-end acceptance.
create table private.commercial_test_growth_release(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.commercial_test_growth_release values(true,false);
alter table private.commercial_test_growth_release enable row level security;
revoke all on private.commercial_test_growth_release from public,anon,authenticated,service_role;

create function private.commercial_test_require_growth_write()
returns void language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_exception_owner();
 perform 1 from private.commercial_test_growth_release where singleton and enabled for share;
 if not found then raise exception 'growth_studio_not_released' using errcode='55000';end if;
end $$;
revoke all on function private.commercial_test_require_growth_write() from public,anon,authenticated,service_role;

create function public.commercial_test_growth_overview(p_limit integer default 50)
returns jsonb language plpgsql security definer set search_path='' as $$
declare at_time timestamptz:=clock_timestamp(); n int:=least(greatest(coalesce(p_limit,50),1),100);
begin
 perform private.commercial_test_require_exception_owner();
 return jsonb_build_object(
 'enabled',exists(select 1 from private.commercial_test_growth_release where singleton and enabled),
 'catalog',(select coalesce(jsonb_agg(to_jsonb(x) order by x.package_id,x.days),'[]'::jsonb) from
 (select distinct on(package_id,days) package_id,days,revision,standard_minor from private.commercial_price_revisions order by package_id,days,revision desc) x),
 'passes',(select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) from (
  select p.id,p.recipient_email,p.allowed_package,p.duration_hours,p.claim_by,p.reason,p.created_at,c.project_id,c.package_id,c.claimed_at,
   z.ends_at,r.revoked_at,case when r.pass_id is not null then 'revoked' when c.pass_id is null and p.claim_by<=at_time then 'claim_expired'
    when c.pass_id is null then 'invited' when z.ends_at is null then 'claimed' when z.ends_at<=at_time then 'expired' else 'active' end status
  from private.commercial_test_access_passes p left join private.commercial_test_access_claims c on c.pass_id=p.id
  left join private.commercial_test_access_revocations r on r.pass_id=p.id
  left join lateral(select max(t.expires_at) ends_at from private.commercial_test_access_periods t where t.pass_id=p.id) z on true
  order by p.created_at desc,p.id limit n) x),
 'offers',(select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) from (
  select o.id,u.email as recipient_email,o.package_id,o.days,o.revision,o.standard_minor,o.discount_bps,o.final_minor,o.reason,o.created_at,o.expires_at,r.revoked_at,
   case when r.exception_id is not null then 'revoked' when o.expires_at<=at_time then 'expired' else 'configured' end status
  from private.commercial_test_exception_offers o left join auth.users u on u.id=o.customer_id
  left join private.commercial_test_exception_revocations r on r.kind='offer' and r.exception_id=o.id
  order by o.created_at desc,o.id limit n) x),
 'rates',(select coalesce(jsonb_agg(to_jsonb(x) order by x.starts_at desc,x.id),'[]'::jsonb) from (
  select e.id,u.email as recipient_email,e.rate_bps,e.reason,e.starts_at,e.ends_at,r.revoked_at,
   case when r.exception_id is not null then 'revoked' when e.ends_at<=at_time then 'expired' else 'configured' end status
  from private.commercial_test_exception_rates e left join private.bmw_affiliates a on a.id=e.affiliate_id left join auth.users u on u.id=a.owner_user_id
  left join private.commercial_test_exception_revocations r on r.kind='rate' and r.exception_id=e.id
  order by e.starts_at desc,e.id limit n) x));
end $$;
revoke all on function public.commercial_test_growth_overview(integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_growth_overview(integer) to authenticated;

create function public.commercial_test_growth_issue_pass(p_email text,p_package text,p_hours int,p_claim_by timestamptz,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_growth_write();
 return private.commercial_test_issue_access_pass(p_email,p_package,p_hours,p_claim_by,p_reason);
end $$;
create function public.commercial_test_growth_offer(p_email text,p_package text,p_days int,p_revision int,p_discount_bps int,p_expiry timestamptz,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare customer uuid;
begin
 perform private.commercial_test_require_growth_write();
 select id into strict customer from auth.users where lower(btrim(email))=lower(btrim(p_email)) and email_confirmed_at is not null;
 return private.commercial_test_create_exception_offer(customer,p_package,p_days,p_revision,p_discount_bps,p_expiry,p_reason);
end $$;
create function public.commercial_test_growth_rate(p_email text,p_rate_bps int,p_expiry timestamptz,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare partner uuid;
begin
 perform private.commercial_test_require_growth_write();
 select a.id into strict partner from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id
 where lower(btrim(u.email))=lower(btrim(p_email)) and u.email_confirmed_at is not null and a.status='active';
 return private.commercial_test_create_exception_rate(partner,p_rate_bps,p_expiry,p_reason);
end $$;
create function public.commercial_test_growth_extend(p_pass uuid,p_request uuid,p_hours int,p_reason text)
returns timestamptz language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_growth_write();
 return private.commercial_test_extend_access_pass(p_pass,p_request,p_hours,p_reason);
end $$;
create function public.commercial_test_growth_revoke(p_kind text,p_id uuid,p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_growth_write();
 if p_kind='pass' then return private.commercial_test_revoke_access_pass(p_id,p_reason);end if;
 return private.commercial_test_revoke_exception(p_kind,p_id,p_reason);
end $$;
revoke all on function public.commercial_test_growth_issue_pass(text,text,int,timestamptz,text),public.commercial_test_growth_offer(text,text,int,int,int,timestamptz,text),public.commercial_test_growth_rate(text,int,timestamptz,text),public.commercial_test_growth_extend(uuid,uuid,int,text),public.commercial_test_growth_revoke(text,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_growth_issue_pass(text,text,int,timestamptz,text),public.commercial_test_growth_offer(text,text,int,int,int,timestamptz,text),public.commercial_test_growth_rate(text,int,timestamptz,text),public.commercial_test_growth_extend(uuid,uuid,int,text),public.commercial_test_growth_revoke(text,uuid,text) to authenticated;
