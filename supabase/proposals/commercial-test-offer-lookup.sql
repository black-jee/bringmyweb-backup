create function public.commercial_test_lookup_offer(p_email text,p_package text,p_days int)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(private.is_platform_owner_aal2(),false) or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 return (select jsonb_build_object('id',o.id,'final_minor',o.final_minor,'expires_at',o.expires_at,'revision',o.revision)
   from private.commercial_test_private_offers o join auth.users u on u.id=o.customer_id
   where lower(u.email)=lower(trim(p_email)) and o.package_id=p_package and o.days=p_days
     and o.revoked_at is null and o.expires_at>statement_timestamp()
   order by o.created_at desc,o.id limit 1);
end $$;
revoke all on function public.commercial_test_lookup_offer(text,text,int) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_lookup_offer(text,text,int) to authenticated;
