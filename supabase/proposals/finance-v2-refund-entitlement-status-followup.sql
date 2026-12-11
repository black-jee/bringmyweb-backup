-- Testing001 only; exact baseline guard, preserve all unrelated access paths.
begin;
do $guard$ begin
 if md5(pg_get_functiondef('public.get_my_site_publishing_entitlement(uuid)'::regprocedure)) is distinct from 'f6bb9616ca577afeb7e05966312ecd33' then raise exception 'refund_entitlement_status_baseline_changed';end if;
end $guard$;
CREATE OR REPLACE FUNCTION public.get_my_site_publishing_entitlement(p_project_id uuid)
 RETURNS TABLE(entitlement_status text, entitlement_type text, starts_at timestamp with time zone, expires_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_owner uuid:=auth.uid(); v_now timestamptz:=statement_timestamp(); b public.site_billing_accounts%rowtype; state text; refund_hold boolean:=false; v_adjusted boolean:=false; v_package text; v_start timestamptz; v_end timestamptz;
begin
 if v_owner is null or not coalesce(private.is_active_account(),false) then raise exception 'account_unavailable' using errcode='42501'; end if;
 if not exists(select 1 from public.site_projects p where p.id=p_project_id and p.owner_user_id=v_owner) then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 state:=private.test_checkout_state(p_project_id,v_owner,v_now);
 select x.* into b from public.site_billing_accounts x where x.project_id=p_project_id and x.owner_user_id=v_owner;
 -- A refund-adjusted Finance V2 interval must replace the original billing
 -- mirror dates in owner status. Leave all non-refund and legacy paths intact.
 if state in ('active','renewal') and b.pricing_version='bmw-finance-v2-test' and exists(
 select 1 from private.finance_v2_orders o join private.finance_v2_refunds f on f.order_id=o.id
 where o.account_id=v_owner and o.project_id=p_project_id and o.status='fulfilled' and o.payment_mode='test') then
   v_adjusted:=true;
   select v.package_id into v_package from public.site_publications p
   join public.site_versions v on v.id=p.version_id and v.project_id=p.project_id and v.owner_user_id=p.owner_user_id
   where p.project_id=p_project_id and p.owner_user_id=v_owner;
   if state='active' and v_package is not null and not private.commercial_test_full_refund_read_hold(v_owner,p_project_id,v_now) then
     select i.starts_at,i.retained_end into v_start,v_end
     from private.finance_v2_refund_paid_intervals(v_owner,p_project_id) i
     join private.finance_v2_orders o on o.id=i.order_id and o.package_id=v_package
     join private.finance_v2_settlements s on s.order_id=o.id and s.account_id=v_owner and s.project_id=p_project_id
     join private.finance_v2_captures c on c.order_id=o.id
     join private.finance_v2_provider_orders po on po.order_id=o.id and po.provider_order_id=c.provider_order_id and po.status='captured'
     where not i.review_required and i.retained_end is not null and i.starts_at<=v_now and v_now<i.retained_end
     and s.fulfilled_at<=v_now and c.recorded_at<=v_now
     order by i.retained_end desc,i.order_id limit 1;
     if found then return query select 'active'::text,'paid'::text,v_start,v_end;return;end if;
     -- The existing gate independently recognizes a still-valid original trial.
     if private.finance_v2_refund_publication_gate(v_owner,p_project_id,v_package,v_now) then
       return query select 'active'::text,'trial'::text,b.first_published_at,b.trial_ends_at;return;
     end if;
   end if;
   -- Preserve independent complimentary access fallback below. Never advertise
   -- original paid validity after refund evidence has removed that proof.
   state:='review';
 end if;
 if state='active' and b.pricing_version='bmw-commercial-test-v1' then
   refund_hold:=private.commercial_test_full_refund_read_hold(v_owner,p_project_id,v_now);
 end if;
 if state='active' and not refund_hold then
   if b.pricing_version='bmw-commercial-test-v1' then
     return query select 'active'::text,'paid'::text,private.commercial_test_paid_coverage_start(b),b.billing_period_end
     where private.commercial_test_paid_coverage_start(b) is not null;
   else
     return query select 'active'::text,'paid'::text,b.billing_period_start,b.billing_period_end;
   end if;
   return;
 end if;
 if exists(select 1 from private.commercial_test_access_bindings x where x.account_id=v_owner and x.project_id=p_project_id) then
   return query select 'active'::text,'complimentary'::text,min(t.starts_at),(select max(z.expires_at) from private.commercial_test_access_periods z where z.pass_id=c.pass_id)
    from private.commercial_test_access_claims c join private.commercial_test_access_periods t on t.pass_id=c.pass_id
    where c.account_id=v_owner and c.project_id=p_project_id and t.starts_at<=v_now and t.expires_at>v_now
    and private.commercial_test_has_access_pass(v_owner,p_project_id,c.package_id,v_now) group by c.pass_id having count(*)>0;
   if found then return;end if;
   if exists(select 1 from private.commercial_test_access_claims c where c.account_id=v_owner and c.project_id=p_project_id
     and not exists(select 1 from private.commercial_test_access_periods t where t.pass_id=c.pass_id)
     and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id))
    and exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled) then
     return query select 'eligible'::text,'complimentary'::text,null::timestamptz,null::timestamptz;return;
   end if;
 end if;
 if v_adjusted then
   -- A gap or unreconciled adjustment is not an active paid entitlement.
   if v_package is not null and not exists(
     select 1 from private.finance_v2_refund_paid_intervals(v_owner,p_project_id) i
     where i.review_required or i.retained_end is null or i.retained_end>v_now
   ) then
     select i.starts_at,i.retained_end into v_start,v_end
     from private.finance_v2_refund_paid_intervals(v_owner,p_project_id) i
     where not i.review_required and i.retained_end<=v_now
     order by i.retained_end desc,i.order_id limit 1;
     if found then return query select 'expired'::text,'paid'::text,v_start,v_end;return;end if;
   end if;
   return query select 'unavailable'::text,'paid'::text,null::timestamptz,null::timestamptz;return;
 end if;
 if refund_hold then return query select 'unavailable'::text,'paid'::text,null::timestamptz,null::timestamptz; return; end if;
 if state='renewal' then return query select 'expired'::text,'paid'::text,b.billing_period_start,b.billing_period_end; return; end if;
 if state='trial' then return query select case when b.trial_ends_at>v_now then 'active' else 'expired' end,'trial'::text,b.first_published_at,b.trial_ends_at; return; end if;
 if state='new' and not exists(select 1 from private.commercial_test_access_bindings x where x.account_id=v_owner) and not exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=v_owner)
 and not exists(select 1 from public.site_billing_accounts x where x.owner_user_id=v_owner)
 and not exists(select 1 from public.site_publications x where x.owner_user_id=v_owner)
 and not exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=v_owner and o.status in ('reserved','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and coalesce(private.site_preview_publishing_release_ready(),false) then return query select 'eligible'::text,'trial'::text,null::timestamptz,null::timestamptz; return; end if;
 return query select 'unavailable'::text,null::text,null::timestamptz,null::timestamptz;
end;$function$;
commit;
