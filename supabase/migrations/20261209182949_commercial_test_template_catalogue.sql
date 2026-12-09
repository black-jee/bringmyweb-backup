create function public.commercial_test_template_catalogue(p_package text)
returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare prices jsonb;
begin
 if auth.uid() is null or not coalesce(private.is_active_account(),false) then raise insufficient_privilege; end if;
 select coalesce(jsonb_agg(jsonb_build_object('days',r.days,'revision',r.revision,'first_minor',r.first_minor,'standard_minor',r.standard_minor) order by r.days),'[]'::jsonb) into prices
 from (select distinct on (days) days,revision,first_minor,standard_minor from private.commercial_price_revisions
 where package_id=p_package and days in (90,365) order by days,revision desc) r;
 return jsonb_build_object('review_only',true,'currency','INR','package_id',p_package,'prices',prices);
end;
$$;
revoke all on function public.commercial_test_template_catalogue(text) from public,anon,authenticated;
grant execute on function public.commercial_test_template_catalogue(text) to authenticated;
