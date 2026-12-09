-- TESTING001 proposal, apply after scheduled offers and monthly/Flex checkout.
-- Review-only availability hints; checkout, quote, legal, account and provider
-- checks remain authoritative. Never activates a release flag.
create or replace function public.commercial_test_template_catalogue(p_package text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare prices jsonb; monthly jsonb; flex jsonb; checkout_enabled boolean;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select exists(select 1 from private.commercial_test_checkout_release where singleton and enabled) into checkout_enabled;
 select coalesce(jsonb_agg(jsonb_build_object('days',r.days,'revision',r.revision,'first_minor',(q.value->>'effective_first_minor')::int,
 'standard_minor',r.standard_minor,'account_price',jsonb_build_object('due_minor',q.value->'due_minor','price_reason',q.value->'price_reason','discount_bps',q.value->'discount_bps'),'campaign',q.value->'campaign') order by r.days),'[]'::jsonb) into prices
 from (select distinct on (days) days,revision,first_minor,standard_minor from private.commercial_price_revisions
 where package_id=p_package and days in (90,365) order by days,revision desc) r
 cross join lateral (select private.commercial_test_account_catalogue_review(p_package,r.days) as value) q;
 select jsonb_build_object('kind','monthly','sku','commercial_test_monthly','days',30,'revision',m.revision,'amount_minor',m.amount_minor,'review_only',true,'payment_enabled',checkout_enabled and exists(select 1 from private.commercial_test_monthly_release where singleton and enabled))
 into monthly from private.commercial_test_monthly_catalogue m where m.package_id=p_package order by m.revision desc limit 1;
 select jsonb_build_object('kind','flex','sku','commercial_test_flex','revision',f.revision,'daily_minor',f.daily_minor,'max_days',30,'review_only',true,
 'payment_enabled',checkout_enabled and exists(select 1 from private.commercial_test_flex_release where singleton and enabled)) into flex from private.commercial_test_flex_prices f where f.package_id=p_package order by f.revision desc limit 1;
 return jsonb_build_object('review_only',true,'currency','INR','package_id',p_package,'payment_enabled',checkout_enabled,'prices',prices,'monthly',monthly,'flex',flex);
end $$;
revoke all on function public.commercial_test_template_catalogue(text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_template_catalogue(text) to authenticated;
