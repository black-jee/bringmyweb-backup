-- Testing001 candidate. Disabled by default, no role elevation or settings mutation endpoint.
begin;
create function public.get_site_legal_operator_status()
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare v_enabled boolean;
begin
 perform private.require_site_legal_operator();
 select enabled into strict v_enabled from private.site_legal_operator_settings where singleton;
 return jsonb_build_object('enabled',v_enabled);
end $fn$;
revoke all on function public.get_site_legal_operator_status() from public,anon,authenticated,service_role;
grant execute on function public.get_site_legal_operator_status() to authenticated;

create function public.get_site_legal_operator_cases(p_limit integer default 30,p_before_received_at timestamptz default null,p_before_case_id uuid default null)
returns table(case_id uuid,project_id uuid,reason_code text,receipt_reference text,received_at timestamptz,review_deadline timestamptz,review_status text,review_revision bigint,site_slug text)
language plpgsql security definer set search_path='' as $fn$
begin
 perform private.require_site_legal_review_enabled();
 if (p_before_received_at is null)<>(p_before_case_id is null) or p_limit is null or p_limit not between 1 and 100 then raise exception using errcode='22023',message='site_legal_page_invalid';end if;
 return query select c.case_id,c.project_id,c.reason_code,c.receipt_reference,c.received_at,c.review_deadline,c.review_status,c.review_revision,p.slug
 from private.site_legal_cases c left join public.site_projects p on p.id=c.project_id
 where p_before_received_at is null or (c.received_at,c.case_id)<(p_before_received_at,p_before_case_id)
 order by c.received_at desc,c.case_id desc limit p_limit;
end $fn$;
revoke all on function public.get_site_legal_operator_cases(integer,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_site_legal_operator_cases(integer,timestamptz,uuid) to authenticated;

create function public.get_site_legal_operator_case_events(p_case_id uuid,p_after_revision bigint default 0,p_limit integer default 50)
returns table(revision bigint,action text,previous_status text,new_status text,decision_reference text,recorded_at timestamptz)
language plpgsql security definer set search_path='' as $fn$
begin
 perform private.require_site_legal_review_enabled();
 if p_case_id is null or p_after_revision is null or p_after_revision<0 or p_limit is null or p_limit not between 1 and 100 then raise exception using errcode='22023',message='site_legal_page_invalid';end if;
 if not exists(select 1 from private.site_legal_cases c where c.case_id=p_case_id) then raise exception using errcode='P0002',message='site_legal_case_missing';end if;
 return query select e.revision,e.action,e.previous_status,e.new_status,e.decision_reference,e.recorded_at from private.site_legal_case_events e where e.case_id=p_case_id and e.revision>p_after_revision order by e.revision limit p_limit;
end $fn$;
revoke all on function public.get_site_legal_operator_case_events(uuid,bigint,integer) from public,anon,authenticated,service_role;
grant execute on function public.get_site_legal_operator_case_events(uuid,bigint,integer) to authenticated;

create function public.find_site_legal_operator_target(p_slug text)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare v_id uuid;v_slug text;
begin
 perform private.require_site_legal_review_enabled();
 if p_slug is null or char_length(btrim(p_slug)) not between 1 and 200 then raise exception using errcode='22023',message='site_legal_target_invalid';end if;
 select p.id,p.slug into strict v_id,v_slug from public.site_projects p where p.slug=btrim(p_slug);
 return jsonb_build_object('project_id',v_id,'slug',v_slug);
exception when no_data_found then raise exception using errcode='P0002',message='site_legal_target_missing';
end $fn$;
revoke all on function public.find_site_legal_operator_target(text) from public,anon,authenticated,service_role;
grant execute on function public.find_site_legal_operator_target(text) to authenticated;

create function public.register_site_legal_operator_case(p_project uuid,p_reason text,p_receipt_reference text,p_received_at timestamptz,p_deadline timestamptz default null)
returns uuid language plpgsql security definer set search_path='' as $fn$
begin
 perform private.require_site_legal_review_enabled();
 perform private.lock_site_legal_target(p_project);
 perform 1 from private.site_legal_operator_settings where singleton and enabled for share;
 if not found then raise exception using errcode='55000',message='site_legal_review_not_released';end if;
 return private.register_site_legal_case(p_project,p_reason,p_receipt_reference,p_received_at,p_deadline);
end $fn$;
revoke all on function public.register_site_legal_operator_case(uuid,text,text,timestamptz,timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.register_site_legal_operator_case(uuid,text,text,timestamptz,timestamptz) to authenticated;

create function public.decide_site_legal_operator_case(p_case_id uuid,p_expected_revision bigint,p_action text,p_reference text)
returns bigint language plpgsql security definer set search_path='' as $fn$
declare v_project uuid;
begin
 perform private.require_site_legal_review_enabled();
 select c.project_id into v_project from private.site_legal_cases c where c.case_id=p_case_id;
 if not found then raise exception using errcode='P0002',message='site_legal_case_missing';end if;
 perform private.lock_site_legal_target(v_project);
 perform 1 from private.site_legal_operator_settings where singleton and enabled for share;
 if not found then raise exception using errcode='55000',message='site_legal_review_not_released';end if;
 return private.decide_site_legal_case(p_case_id,p_expected_revision,p_action,p_reference);
end $fn$;
revoke all on function public.decide_site_legal_operator_case(uuid,bigint,text,text) from public,anon,authenticated,service_role;
grant execute on function public.decide_site_legal_operator_case(uuid,bigint,text,text) to authenticated;
commit;
