-- Owner-only exact verified-email lookup for personal offer management.
-- No enumeration, partial search, contact export or access grant.
create function public.finance_v2_owner_offer_recipient(p_email text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); email_key text:=lower(btrim(p_email)); recipient uuid; matches integer;
begin
 if not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_owner_unavailable' using errcode='42501';end if;
 if email_key is null or length(email_key) not between 3 and 254 or email_key !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'finance_v2_email_invalid' using errcode='22023';end if;
 select count(*),(array_agg(u.id))[1] into matches,recipient from auth.users u
 where lower(btrim(u.email))=email_key and u.email_confirmed_at is not null
 and (u.banned_until is null or u.banned_until<=clock_timestamp())
 and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id);
 if matches<>1 then return null;end if;
 return jsonb_build_object('account_id',recipient,'email',email_key,'offers',public.finance_v2_owner_personal_offers(recipient));
end $$;
revoke all on function public.finance_v2_owner_offer_recipient(text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_offer_recipient(text) to authenticated;
