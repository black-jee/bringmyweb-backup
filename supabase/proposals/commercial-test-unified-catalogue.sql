-- TESTING001 PROPOSAL ONLY. Install after exception checkout and Flex catalogue.
-- Supersedes the ordinary-only shared-fixed-plan-review proposal in a complete
-- commercial installation. Never install both. Preserves the existing quote,
-- reservation, Flex duration, exception offer holds and payment release guards.
-- No new payment SKU is accepted here. No production deployment.
create function private.commercial_test_account_catalogue_review(p_package text,p_days integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare package text:=p_package; price private.commercial_price_revisions%rowtype; first_purchase boolean; due int; personal int; reason text; exceptional private.commercial_test_exception_offers%rowtype;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 if p_days is null or p_days not in (90,365) then raise exception 'fixed_review_term_invalid';end if;
 select * into strict price from private.commercial_price_revisions where package_id=package and days=p_days order by revision desc limit 1;
 select not exists(select 1 from private.commercial_test_acquisitions where account_id=auth.uid()) into first_purchase;
 due:=case when first_purchase then price.first_minor else price.standard_minor end;
 reason:=case when due<price.standard_minor then 'introductory' else 'standard' end;
 select min(f.final_minor) into personal from private.commercial_test_private_offers f where f.customer_id=auth.uid()
 and f.package_id=package and f.days=p_days and f.revision=price.revision and f.revoked_at is null and f.expires_at>statement_timestamp()
 and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'));
 if personal<due then due:=personal; reason:='personal'; end if;
 if exists(select 1 from private.commercial_test_exception_checkout_release where singleton and enabled) then
 select e.* into exceptional from private.commercial_test_exception_offers e where e.customer_id=auth.uid() and e.package_id=package and e.days=p_days and e.revision=price.revision and e.standard_minor=price.standard_minor and e.created_at<=statement_timestamp() and (e.expires_at is null or e.expires_at>statement_timestamp()) and e.final_minor<due
 and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='offer' and r.exception_id=e.id)
 and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=e.id and h.state in ('held','redeemed')) order by e.final_minor,e.created_at desc,e.id limit 1;
 if found then return jsonb_build_object('review_only',true,'currency','INR','days',price.days,'revision',price.revision,'due_minor',exceptional.final_minor,'renewal_minor',price.standard_minor,'price_reason','exceptional','exception_offer_id',exceptional.id,'discount_bps',exceptional.discount_bps); end if;
 end if;
 return jsonb_build_object('review_only',true,'currency','INR','days',price.days,'revision',price.revision,
  'due_minor',due,'renewal_minor',price.standard_minor,'price_reason',reason);
end $$;
revoke all on function private.commercial_test_account_catalogue_review(text,integer) from public,anon,authenticated,service_role;
create or replace function public.commercial_test_review_my_price(p_draft uuid,p_days integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare package text; flex private.commercial_test_flex_prices%rowtype;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select d.package_id into strict package from public.site_drafts d join public.site_projects p on p.id=d.project_id
 where d.id=p_draft and d.owner_user_id=auth.uid() and p.owner_user_id=auth.uid();
 if p_days between 1 and 30 then
   select * into strict flex from private.commercial_test_flex_prices f where f.package_id=package order by f.revision desc limit 1;
   return jsonb_build_object('review_only',true,'currency','INR','days',p_days,'revision',flex.revision,
     'due_minor',p_days*flex.daily_minor,'renewal_minor',p_days*flex.daily_minor,'price_reason','flex','daily_minor',flex.daily_minor);
 end if;
 return private.commercial_test_account_catalogue_review(package,p_days);
end $$;
revoke all on function public.commercial_test_review_my_price(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_review_my_price(uuid,integer) to authenticated;
-- Separate product identity. The ₹399/₹499 amounts remain a review-only
-- proposal, not an exception to the existing fixed-plan checkout minimum.
create table private.commercial_test_monthly_catalogue(
 package_id text not null check(package_id in ('tpl_biostudio_v1','tpl_skillbridge_education_v1')),
 revision integer not null check(revision>0),
 amount_minor integer not null check(amount_minor between 1000 and 10000000),
 created_at timestamptz not null default clock_timestamp(),
 primary key(package_id,revision)
);
alter table private.commercial_test_monthly_catalogue enable row level security;
revoke all on private.commercial_test_monthly_catalogue from public,anon,authenticated,service_role;
insert into private.commercial_test_monthly_catalogue(package_id,revision,amount_minor) values
 ('tpl_biostudio_v1',1,39900),('tpl_skillbridge_education_v1',1,49900);
create trigger commercial_test_monthly_catalogue_immutable before update or delete on private.commercial_test_monthly_catalogue
 for each row execute function private.commercial_test_immutable_evidence();
create or replace function public.commercial_test_template_catalogue(p_package text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare prices jsonb; monthly jsonb; flex jsonb;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select coalesce(jsonb_agg(jsonb_build_object('days',r.days,'revision',r.revision,'first_minor',r.first_minor,
 'standard_minor',r.standard_minor,'account_price',jsonb_build_object('due_minor',q.value->'due_minor','price_reason',q.value->'price_reason','discount_bps',q.value->'discount_bps')) order by r.days),'[]'::jsonb) into prices
 from (select distinct on (days) days,revision,first_minor,standard_minor from private.commercial_price_revisions
 where package_id=p_package and days in (90,365) order by days,revision desc) r
 cross join lateral (select private.commercial_test_account_catalogue_review(p_package,r.days) as value) q;
 select jsonb_build_object('kind','monthly','sku','commercial_test_monthly','days',30,'revision',m.revision,'amount_minor',m.amount_minor,'review_only',true,'payment_enabled',false)
 into monthly from private.commercial_test_monthly_catalogue m where m.package_id=p_package order by m.revision desc limit 1;
 select jsonb_build_object('kind','flex','sku','commercial_test_flex','revision',f.revision,'daily_minor',f.daily_minor,'max_days',30,'review_only',true,
 'payment_enabled',false) into flex from private.commercial_test_flex_prices f where f.package_id=p_package order by f.revision desc limit 1;
 return jsonb_build_object('review_only',true,'currency','INR','package_id',p_package,'prices',prices,'monthly',monthly,'flex',flex);
end $$;
revoke all on function public.commercial_test_template_catalogue(text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_template_catalogue(text) to authenticated;
