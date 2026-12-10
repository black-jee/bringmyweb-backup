-- One read-only customer ledger for the new finance system.
-- Historical legacy records remain separately recoverable.
create function public.finance_v2_my_history(p_project uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); rows jsonb; more boolean;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 if p_project is not null and not exists(select 1 from public.site_projects p where p.id=p_project and p.owner_user_id=actor) then raise exception 'finance_v2_project_not_owned' using errcode='42501';end if;
 with recent as (
  select o.*,p.status provider_status,c.recorded_at capture_recorded_at,s.starts_at,s.expires_at,s.fulfilled_at
  from private.finance_v2_orders o
  left join private.finance_v2_provider_orders p on p.order_id=o.id
  left join private.finance_v2_captures c on c.order_id=o.id
  left join private.finance_v2_settlements s on s.order_id=o.id
  where o.account_id=actor and (p_project is null or o.project_id=p_project)
  order by o.created_at desc,o.id desc limit 51
 ), numbered as (select *,row_number() over(order by created_at desc,id desc) rn from recent)
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',id,'project_id',project_id,'label',plan_label,'days',duration_days,
  'amount_minor',amount_minor,'currency',currency,'payment_mode',payment_mode,'created_at',created_at,
  'status',case when status='fulfilled' and fulfilled_at is not null then 'fulfilled'
   when status='cancelled' then 'cancelled'
   when capture_recorded_at is not null then 'captured_pending'
   when provider_status in ('requesting','provider_unknown') then 'reconciliation_required'
   when provider_status='created' then 'payment_pending' else 'reserved' end,
  'starts_at',starts_at,'expires_at',expires_at,'capture_recorded_at',capture_recorded_at
 ) order by created_at desc,id desc) filter(where rn<=50),'[]'::jsonb),coalesce(bool_or(rn=51),false)
 into rows,more from numbered;
 return jsonb_build_object('currency','INR','mode','test','rows',rows,'has_more',more);
end $$;
revoke all on function public.finance_v2_my_history(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_my_history(uuid) to authenticated;
