-- Testing001 only. Targeted owner-finance MFA correction; do not change global owner helper or customer auth.
do $$begin
 if md5(pg_get_functiondef('public.commercial_owner_draft_prices()'::regprocedure)) is distinct from '9045bb3442a1f65e6853196f25214f86' then raise exception 'owner_finance_baseline_changed_commercial_owner_draft_prices';end if;
 if md5(pg_get_functiondef('public.commercial_owner_revise_price(text,integer,integer,integer,integer)'::regprocedure)) is distinct from 'febf48dc908efb78b2bc355e3b0c0c85' then raise exception 'owner_finance_baseline_changed_commercial_owner_revise_price';end if;
 if md5(pg_get_functiondef('public.commercial_test_lookup_offer(text,text,integer)'::regprocedure)) is distinct from '6f72f0e95f28643b3a8f94f7e0c14e07' then raise exception 'owner_finance_baseline_changed_commercial_test_lookup_offer';end if;
 if md5(pg_get_functiondef('public.commercial_test_offer_to_customer(text,text,integer,integer,integer,timestamp with time zone)'::regprocedure)) is distinct from 'e2f6a3ade36dc366cc1c6d3348e7c372' then raise exception 'owner_finance_baseline_changed_commercial_test_offer_to_customer';end if;
 if md5(pg_get_functiondef('public.commercial_test_revoke_offer(uuid)'::regprocedure)) is distinct from 'a769108db5e2ebd4e68b387afd9ea081' then raise exception 'owner_finance_baseline_changed_commercial_test_revoke_offer';end if;
end $$;
CREATE OR REPLACE FUNCTION public.commercial_owner_draft_prices()
 RETURNS TABLE(package_id text, days integer, revision integer, standard_minor integer, first_minor integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null or (auth.jwt()->>'aal') is distinct from 'aal2' or not coalesce(private.is_platform_owner_aal2(),false) or not coalesce(private.is_active_account_for_write(),false) then
    raise insufficient_privilege;
  end if;
  return query select distinct on (p.package_id,p.days) p.package_id,p.days,p.revision,p.standard_minor,p.first_minor
    from private.commercial_price_revisions p order by p.package_id,p.days,p.revision desc;
end $function$;
CREATE OR REPLACE FUNCTION public.commercial_owner_revise_price(p_package text, p_days integer, p_revision integer, p_standard_minor integer, p_first_minor integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare current_revision integer;
begin
  if auth.uid() is null or (auth.jwt()->>'aal') is distinct from 'aal2' or not coalesce(private.is_platform_owner_aal2(),false) or not coalesce(private.is_active_account_for_write(),false) then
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
end $function$;
CREATE OR REPLACE FUNCTION public.commercial_test_lookup_offer(p_email text, p_package text, p_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or (auth.jwt()->>'aal') is distinct from 'aal2' or not coalesce(private.is_platform_owner_aal2(),false) or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 return (select jsonb_build_object('id',o.id,'final_minor',o.final_minor,'expires_at',o.expires_at,'revision',o.revision)
   from private.commercial_test_private_offers o join auth.users u on u.id=o.customer_id
   where lower(u.email)=lower(trim(p_email)) and o.package_id=p_package and o.days=p_days
     and o.revoked_at is null and o.expires_at>statement_timestamp()
   order by o.created_at desc,o.id limit 1);
end $function$;
CREATE OR REPLACE FUNCTION public.commercial_test_offer_to_customer(p_email text, p_package text, p_days integer, p_revision integer, p_final_minor integer, p_expires_at timestamp with time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare customer uuid; offer uuid; price private.commercial_price_revisions%rowtype;
begin
 if auth.uid() is null or (auth.jwt()->>'aal') is distinct from 'aal2' or not coalesce(private.is_platform_owner_aal2(),false) or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select id into strict customer from auth.users where lower(email)=lower(trim(p_email)) and email_confirmed_at is not null;
 select * into strict price from private.commercial_price_revisions where package_id=p_package and days=p_days order by revision desc limit 1;
 if price.revision is distinct from p_revision or p_final_minor>=price.standard_minor then raise exception 'Review the current renewal price'; end if;
 perform pg_advisory_xact_lock(hashtextextended(customer::text||p_package||p_days::text,0));
 update private.commercial_test_private_offers set revoked_at=clock_timestamp()
 where customer_id=customer and package_id=p_package and days=p_days and revoked_at is null;
 insert into private.commercial_test_private_offers(customer_id,package_id,days,revision,final_minor,expires_at,created_by)
 values(customer,p_package,p_days,p_revision,p_final_minor,p_expires_at,auth.uid()) returning id into offer;
 return offer;
end $function$;
CREATE OR REPLACE FUNCTION public.commercial_test_revoke_offer(p_offer uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or (auth.jwt()->>'aal') is distinct from 'aal2' or not coalesce(private.is_platform_owner_aal2(),false) or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 update private.commercial_test_private_offers set revoked_at=clock_timestamp() where id=p_offer and revoked_at is null;
 return found;
end $function$;
-- Existing grants are preserved by CREATE OR REPLACE; verify no expanded access.
do $$declare f text;begin
 foreach f in array array['public.commercial_owner_draft_prices()','public.commercial_owner_revise_price(text,integer,integer,integer,integer)','public.commercial_test_lookup_offer(text,text,integer)','public.commercial_test_offer_to_customer(text,text,integer,integer,integer,timestamp with time zone)','public.commercial_test_revoke_offer(uuid)'] loop
 if has_function_privilege('anon',f,'EXECUTE') or has_function_privilege('service_role',f,'EXECUTE') or not has_function_privilege('authenticated',f,'EXECUTE') then raise exception 'owner_finance_acl_changed %',f;end if;
 end loop;
end $$;
