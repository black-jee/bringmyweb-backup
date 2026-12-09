-- TESTING001 ONLY; not an approved production partner agreement.
-- Preserve existing active affiliates, financial records and owner decisions.
-- Pending accounts must supply an application before approval. Old direct
-- registration is revoked only when this reviewed proposal is installed.
create table private.bmw_test_affiliate_applications(
 affiliate_id uuid primary key references private.bmw_affiliates(id) on delete cascade,
 full_name text not null check(length(full_name) between 2 and 100),
 contact_phone text not null check(contact_phone ~ '^\\+?[0-9]{10,15}$'),
 city text not null check(length(city) between 2 and 100),
 promotion_method text not null check(promotion_method in ('social','personal','local','marketing','education','other')),
 profile_url text check(profile_url is null or (length(profile_url)<=500 and profile_url ~ '^https://[^[:space:]]+$')),
 promotion_summary text not null check(length(promotion_summary) between 20 and 1000),
 terms_version text not null check(terms_version='partner-application-test-v1'),
 submitted_at timestamptz not null default clock_timestamp()
);
alter table private.bmw_test_affiliate_applications enable row level security;
revoke all on private.bmw_test_affiliate_applications from public,anon,authenticated,service_role;

create function public.bmw_test_affiliate_apply(p_name text,p_phone text,p_city text,p_method text,p_profile text,p_summary text,p_adult boolean,p_consent boolean,p_terms_version text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); a private.bmw_affiliates%rowtype; registered uuid;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 if not exists(select 1 from auth.users u where u.id=actor and u.email_confirmed_at is not null and u.email is not null) then raise exception 'affiliate_verified_email_required';end if;
 if p_adult is distinct from true or p_consent is distinct from true or p_terms_version is distinct from 'partner-application-test-v1' or
 length(btrim(coalesce(p_name,''))) not between 2 and 100 or coalesce(p_phone,'') !~ '^\\+?[0-9]{10,15}$' or
 length(btrim(coalesce(p_city,''))) not between 2 and 100 or p_method is null or p_method not in ('social','personal','local','marketing','education','other') or
 (nullif(btrim(coalesce(p_profile,'')),'') is not null and (length(btrim(p_profile))>500 or btrim(p_profile) !~ '^https://[^[:space:]]+$')) or
 length(btrim(coalesce(p_summary,''))) not between 20 and 1000 then raise exception 'affiliate_application_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('bmw-affiliate-apply:'||actor::text,0));
 -- Existing register function checks the program release and creates pending only.
 registered:=private.bmw_affiliate_register();
 select * into strict a from private.bmw_affiliates where id=registered for update;
 if a.owner_user_id is distinct from actor or a.status<>'pending' then raise exception 'affiliate_application_not_pending';end if;
 insert into private.bmw_test_affiliate_applications(affiliate_id,full_name,contact_phone,city,promotion_method,profile_url,promotion_summary,terms_version)
 values(a.id,btrim(p_name),p_phone,btrim(p_city),p_method,nullif(btrim(coalesce(p_profile,'')),''),btrim(p_summary),p_terms_version)
 on conflict(affiliate_id) do nothing;
 return a.id;
end $$;
create function public.bmw_test_affiliate_application_status()
returns jsonb language plpgsql security definer set search_path='' as $$
declare a private.bmw_affiliates%rowtype;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 select * into a from private.bmw_affiliates where owner_user_id=auth.uid();
 return jsonb_build_object('status',a.status,'application_submitted',exists(select 1 from private.bmw_test_affiliate_applications where affiliate_id=a.id));
end $$;
create function public.bmw_test_affiliate_application_review(p_affiliate uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.bmw_affiliate_require_operator();
 return (select to_jsonb(x) from private.bmw_test_affiliate_applications x where x.affiliate_id=p_affiliate);
end $$;
create function private.bmw_test_require_affiliate_application()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.status='pending' and new.status='active' and not exists(select 1 from private.bmw_test_affiliate_applications where affiliate_id=new.id) then raise exception 'affiliate_application_required';end if;
 return new;
end $$;
create trigger bmw_test_require_affiliate_application before update of status on private.bmw_affiliates for each row execute function private.bmw_test_require_affiliate_application();
revoke all on function private.bmw_test_require_affiliate_application() from public,anon,authenticated,service_role;
revoke all on function public.bmw_affiliate_register(),private.bmw_affiliate_register() from public,anon,authenticated,service_role;
revoke all on function public.bmw_test_affiliate_apply(text,text,text,text,text,text,boolean,boolean,text),public.bmw_test_affiliate_application_status(),public.bmw_test_affiliate_application_review(uuid) from public,anon,authenticated,service_role;
grant execute on function public.bmw_test_affiliate_apply(text,text,text,text,text,text,boolean,boolean,text),public.bmw_test_affiliate_application_status(),public.bmw_test_affiliate_application_review(uuid) to authenticated;
