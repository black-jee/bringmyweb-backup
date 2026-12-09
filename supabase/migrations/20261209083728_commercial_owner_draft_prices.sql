-- Draft publishing prices. Checkout continues to honour its original contracts.
create table private.commercial_price_revisions (
  package_id text not null check (package_id in ('tpl_biostudio_v1','tpl_skillbridge_education_v1')),
  days integer not null check (days in (90,365)),
  revision integer not null check (revision > 0),
  standard_minor integer not null check (standard_minor between 50000 and 10000000),
  first_minor integer not null check (first_minor between 50000 and standard_minor),
  created_at timestamptz not null default now(),
  changed_by uuid,
  primary key (package_id,days,revision)
);
alter table private.commercial_price_revisions enable row level security;
revoke all on private.commercial_price_revisions from public,anon,authenticated,service_role;
insert into private.commercial_price_revisions(package_id,days,revision,standard_minor,first_minor) values
  ('tpl_biostudio_v1',90,1,69900,54900),
  ('tpl_skillbridge_education_v1',90,1,89900,74900),
  ('tpl_biostudio_v1',365,1,199900,199900),
  ('tpl_skillbridge_education_v1',365,1,249900,249900);

create function public.commercial_owner_draft_prices()
returns table(package_id text,days integer,revision integer,standard_minor integer,first_minor integer)
language plpgsql stable security definer set search_path='' as $$
begin
  if not coalesce(private.is_platform_owner_aal2(),false) or not coalesce(private.is_active_account_for_write(),false) then
    raise insufficient_privilege;
  end if;
  return query select distinct on (p.package_id,p.days) p.package_id,p.days,p.revision,p.standard_minor,p.first_minor
    from private.commercial_price_revisions p order by p.package_id,p.days,p.revision desc;
end $$;

create function public.commercial_owner_revise_price(p_package text,p_days integer,p_revision integer,p_standard_minor integer,p_first_minor integer)
returns integer language plpgsql security definer set search_path='' as $$
declare current_revision integer;
begin
  if not coalesce(private.is_platform_owner_aal2(),false) or not coalesce(private.is_active_account_for_write(),false) then
    raise insufficient_privilege;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('commercial-price:' || p_package || ':' || p_days::text,0));
  select max(revision) into current_revision from private.commercial_price_revisions where package_id=p_package and days=p_days;
  if current_revision is null or p_revision is distinct from current_revision then
    raise exception 'Price changed. Refresh the catalogue.' using errcode='40001';
  end if;
  insert into private.commercial_price_revisions(package_id,days,revision,standard_minor,first_minor,changed_by)
    values(p_package,p_days,current_revision+1,p_standard_minor,p_first_minor,auth.uid());
  return current_revision+1;
end $$;
revoke all on function public.commercial_owner_draft_prices(),public.commercial_owner_revise_price(text,integer,integer,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_owner_draft_prices(),public.commercial_owner_revise_price(text,integer,integer,integer,integer) to authenticated;
