begin;
do $pre$ begin if exists(select 1 from private.site_legal_operator_settings where enabled) or exists(select 1 from private.site_legal_cases) then raise exception 'operator_api_rollback_not_safe';end if;end $pre$;
drop function public.get_site_legal_operator_status();
drop function public.get_site_legal_operator_cases(integer,timestamptz,uuid);
drop function public.get_site_legal_operator_case_events(uuid,bigint,integer);
drop function public.find_site_legal_operator_target(text);
drop function public.register_site_legal_operator_case(uuid,text,text,timestamptz,timestamptz);
drop function public.decide_site_legal_operator_case(uuid,bigint,text,text);
commit;
