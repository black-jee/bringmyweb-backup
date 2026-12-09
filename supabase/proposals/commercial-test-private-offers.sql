-- Test price review. No order, charge, redemption or entitlement writes.
create table private.commercial_test_private_offers (
 id uuid primary key default gen_random_uuid(),
 customer_id uuid not null references auth.users(id) on delete cascade,
 package_id text not null, days int not null, revision int not null,
 final_minor int not null check(final_minor between 50000 and 10000000),
 expires_at timestamptz not null, created_at timestamptz not null default clock_timestamp(),
 created_by uuid not null, revoked_at timestamptz,
 foreign key(package_id,days,revision) references private.commercial_price_revisions(package_id,days,revision),
 check(expires_at>created_at)
);
create index commercial_private_offer_customer on private.commercial_test_private_offers(customer_id,package_id,days);
alter table private.commercial_test_private_offers enable row level security;
revoke all on private.commercial_test_private_offers from public,anon,authenticated,service_role;

create function public.commercial_test_offer_to_customer(p_email text,p_package text,p_days int,p_revision int,p_final_minor int,p_expires_at timestamptz)
returns uuid language plpgsql security definer set search_path='' as $$
declare customer uuid; offer uuid; price private.commercial_price_revisions%rowtype;
begin
 if not coalesce(private.is_platform_owner_aal2(),false) or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select id into strict customer from auth.users where lower(email)=lower(trim(p_email)) and email_confirmed_at is not null;
 select * into strict price from private.commercial_price_revisions where package_id=p_package and days=p_days order by revision desc limit 1;
 if price.revision is distinct from p_revision or p_final_minor>=price.standard_minor then raise exception 'Review the current renewal price'; end if;
 perform pg_advisory_xact_lock(hashtextextended(customer::text||p_package||p_days::text,0));
 update private.commercial_test_private_offers set revoked_at=clock_timestamp()
 where customer_id=customer and package_id=p_package and days=p_days and revoked_at is null;
 insert into private.commercial_test_private_offers(customer_id,package_id,days,revision,final_minor,expires_at,created_by)
 values(customer,p_package,p_days,p_revision,p_final_minor,p_expires_at,auth.uid()) returning id into offer;
 return offer;
end $$;

create function public.commercial_test_revoke_offer(p_offer uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not coalesce(private.is_platform_owner_aal2(),false) or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 update private.commercial_test_private_offers set revoked_at=clock_timestamp() where id=p_offer and revoked_at is null;
 return found;
end $$;

create function public.commercial_test_review_my_price(p_draft uuid,p_days int)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare package text; price private.commercial_price_revisions%rowtype; first_purchase boolean; due int; personal int; reason text;
begin
 if not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select d.package_id into strict package from public.site_drafts d join public.site_projects p on p.id=d.project_id
 where d.id=p_draft and d.owner_user_id=auth.uid() and p.owner_user_id=auth.uid();
 select * into strict price from private.commercial_price_revisions where package_id=package and days=p_days order by revision desc limit 1;
 select not exists(select 1 from private.commercial_test_acquisitions where account_id=auth.uid()) into first_purchase;
 due:=case when first_purchase then price.first_minor else price.standard_minor end;
 reason:=case when due<price.standard_minor then 'introductory' else 'standard' end;
 select min(final_minor) into personal from private.commercial_test_private_offers where customer_id=auth.uid()
 and package_id=package and days=p_days and revision=price.revision and revoked_at is null and expires_at>statement_timestamp();
 if personal<due then due:=personal; reason:='personal'; end if;
 return jsonb_build_object('review_only',true,'currency','INR','days',price.days,'revision',price.revision,
  'due_minor',due,'renewal_minor',price.standard_minor,'price_reason',reason);
end $$;
revoke all on function public.commercial_test_offer_to_customer(text,text,int,int,int,timestamptz),public.commercial_test_revoke_offer(uuid),public.commercial_test_review_my_price(uuid,int) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_offer_to_customer(text,text,int,int,int,timestamptz),public.commercial_test_revoke_offer(uuid),public.commercial_test_review_my_price(uuid,int) to authenticated;
