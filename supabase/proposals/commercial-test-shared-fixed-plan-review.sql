-- PREVIEW ONLY. Apply only after explicit release approval and reconciliation
-- with the final offer-hold, exceptional-offer and Flex checkout proposals.
-- This proposal matches the currently installed ordinary fixed-price review.
-- It never creates a draft, reservation, order, entitlement or payment.
-- Monthly remains a separate proposed fixed-duration product; do not encode
-- it as p_days=30 in the Flex lane or weaken existing ₹500 constraints.
create function private.commercial_test_account_fixed_review(p_package text,p_days integer)
returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); price private.commercial_price_revisions%rowtype;
 first_purchase boolean; due int; personal int; reason text;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise insufficient_privilege; end if;
 if p_days is null or p_days not in (90,365) then raise exception 'fixed_review_term_invalid'; end if;
 select * into strict price from private.commercial_price_revisions where package_id=p_package and days=p_days order by revision desc limit 1;
 select not exists(select 1 from private.commercial_test_acquisitions where account_id=actor) into first_purchase;
 due:=case when first_purchase then price.first_minor else price.standard_minor end;
 reason:=case when due<price.standard_minor then 'introductory' else 'standard' end;
 select min(final_minor) into personal from private.commercial_test_private_offers
 where customer_id=actor and package_id=p_package and days=p_days and revision=price.revision
 and revoked_at is null and expires_at>statement_timestamp();
 if personal<due then due:=personal; reason:='personal'; end if;
 return jsonb_build_object('review_only',true,'currency','INR','days',price.days,'revision',price.revision,
  'due_minor',due,'renewal_minor',price.standard_minor,'price_reason',reason);
end $$;
revoke all on function private.commercial_test_account_fixed_review(text,integer) from public,anon,authenticated,service_role;

create or replace function public.commercial_test_template_catalogue(p_package text)
returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare prices jsonb;
begin
 if auth.uid() is null or not coalesce(private.is_active_account(),false) then raise insufficient_privilege; end if;
 select coalesce(jsonb_agg(jsonb_build_object('days',r.days,'revision',r.revision,'first_minor',r.first_minor,
 'standard_minor',r.standard_minor,'account_price',jsonb_build_object('due_minor',q.value->'due_minor','price_reason',q.value->'price_reason')) order by r.days),'[]'::jsonb) into prices
 from (select distinct on (days) days,revision,first_minor,standard_minor from private.commercial_price_revisions
 where package_id=p_package and days in (90,365) order by days,revision desc) r
 cross join lateral (select private.commercial_test_account_fixed_review(p_package,r.days) as value) q;
 return jsonb_build_object('review_only',true,'currency','INR','package_id',p_package,'prices',prices);
end $$;
revoke all on function public.commercial_test_template_catalogue(text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_template_catalogue(text) to authenticated;

create or replace function public.commercial_test_review_my_price(p_draft uuid,p_days integer)
returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare package text;
begin
 if not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select d.package_id into strict package from public.site_drafts d join public.site_projects p on p.id=d.project_id
 where d.id=p_draft and d.owner_user_id=auth.uid() and p.owner_user_id=auth.uid();
 return private.commercial_test_account_fixed_review(package,p_days);
end $$;
revoke all on function public.commercial_test_review_my_price(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_review_my_price(uuid,integer) to authenticated;
