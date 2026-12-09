-- Testing001 only; apply after monthly checkout. Owner-controlled catalogue
-- revisions are separate from campaign discounts. No release flag is enabled.
alter table private.commercial_test_monthly_catalogue
 add column changed_by uuid,
 add column reason text,
 add constraint commercial_monthly_revision_audit check(
  (revision=1 and changed_by is null and reason is null) or
  (changed_by is not null and reason is not null and length(btrim(reason)) between 8 and 500)
 );
create function public.commercial_test_owner_monthly_prices()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_exception_owner();
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.package_id) from
 (select distinct on(package_id) package_id,revision,amount_minor,created_at,reason
 from private.commercial_test_monthly_catalogue order by package_id,revision desc) x),'[]'::jsonb);
end $$;
create function public.commercial_test_owner_revise_monthly(p_package text,p_revision integer,p_amount_minor integer,p_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); price private.commercial_test_monthly_catalogue%rowtype;
begin
 if actor is null then raise insufficient_privilege;end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 if p_package is null or p_revision is null or p_amount_minor is null or p_amount_minor not between 1000 and 10000000 or length(btrim(coalesce(p_reason,''))) not between 8 and 500 then raise exception 'monthly_price_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-monthly-price:'||p_package,0));
 select * into price from private.commercial_test_monthly_catalogue where package_id=p_package order by revision desc limit 1;
 if not found then raise exception 'monthly_template_unavailable';end if;
 if price.revision is distinct from p_revision then raise exception 'monthly_catalog_changed' using errcode='40001';end if;
 if price.amount_minor=p_amount_minor then return price.revision;end if;
 insert into private.commercial_test_monthly_catalogue(package_id,revision,amount_minor,changed_by,reason)
 values(p_package,price.revision+1,p_amount_minor,actor,btrim(p_reason));
 return price.revision+1;
end $$;
revoke all on function public.commercial_test_owner_monthly_prices(),public.commercial_test_owner_revise_monthly(text,integer,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_owner_monthly_prices(),public.commercial_test_owner_revise_monthly(text,integer,integer,text) to authenticated;
