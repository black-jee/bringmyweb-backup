-- REVIEW ONLY. Requires installed private legal foundation. Do not seed draft text.
begin;
create table private.site_legal_policy_texts (
 version text primary key,
 content_sha256 text not null,
 policy_text text not null check(octet_length(policy_text) between 1 and 262144),
 foreign key(version,content_sha256) references private.site_legal_policy_bundles(version,content_sha256),
 check(content_sha256=encode(sha256(convert_to(policy_text,'UTF8')),'hex'))
);
alter table private.site_legal_policy_texts enable row level security;
revoke all on private.site_legal_policy_texts from public,anon,authenticated,service_role;

-- Only the authenticated owner of the exact saved revision may read acceptance state.
-- Disabled is distinct from a misconfigured or not-yet-effective enabled release.
create function public.get_my_site_legal_acceptance(p_draft_id uuid,p_revision bigint)
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare v_owner uuid:=auth.uid();v_project uuid;v_enabled boolean;v_version text;v_hash text;v_text text;
begin
 if v_owner is null or not coalesce(private.is_active_account(),false) then
 raise exception using errcode='42501',message='site_legal_account_required';end if;
 select d.project_id into v_project from public.site_drafts d join public.site_projects p on p.id=d.project_id and p.owner_user_id=d.owner_user_id
 where d.id=p_draft_id and d.owner_user_id=v_owner and d.revision=p_revision;
 if not found then raise exception using errcode='42501',message='site_legal_draft_not_current_or_owned';end if;
 select enabled into strict v_enabled from private.site_legal_acceptance_settings where singleton;
 if not v_enabled then return jsonb_build_object('enabled',false);end if;
 select b.version,b.content_sha256,t.policy_text into v_version,v_hash,v_text
 from private.site_legal_acceptance_settings s join private.site_legal_policy_bundles b on b.version=s.current_version
 join private.site_legal_policy_texts t on (t.version,t.content_sha256)=(b.version,b.content_sha256)
 where s.singleton and s.enabled and b.effective_at<=statement_timestamp();
 if not found then raise exception using errcode='55000',message='site_legal_policy_unavailable';end if;
 return jsonb_build_object('enabled',true,'version',v_version,'sha256',v_hash,'policy_text',v_text,
 'accepted',private.site_legal_acceptance_confirmed(v_owner,v_project,p_draft_id,p_revision));
end $fn$;
revoke all on function public.get_my_site_legal_acceptance(uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function public.get_my_site_legal_acceptance(uuid,bigint) to authenticated;

create function public.record_my_site_legal_acceptance(p_draft_id uuid,p_revision bigint,p_version text,p_sha256 text,p_accepted boolean)
returns timestamptz language plpgsql security definer set search_path='' as $fn$
declare v_state jsonb;
begin
 -- Acquire existing account lock before policy/settings locks to preserve ordering.
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then
 raise exception using errcode='42501',message='site_legal_account_required';end if;
 if p_accepted is distinct from true then raise exception using errcode='22023',message='site_legal_explicit_acceptance_required';end if;
 perform 1 from private.site_legal_acceptance_settings where singleton for share;
 v_state:=public.get_my_site_legal_acceptance(p_draft_id,p_revision);
 if (v_state->>'enabled') is distinct from 'true' then raise exception using errcode='55000',message='site_legal_policy_not_released';end if;
 if p_version is distinct from (v_state->>'version') or p_sha256 is distinct from (v_state->>'sha256') then
 raise exception using errcode='22023',message='site_legal_policy_changed';end if;
 return private.record_site_legal_acceptance_internal(p_draft_id,p_revision,p_version,p_sha256,p_accepted);
end $fn$;
revoke all on function public.record_my_site_legal_acceptance(uuid,bigint,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.record_my_site_legal_acceptance(uuid,bigint,text,text,boolean) to authenticated;
commit;
