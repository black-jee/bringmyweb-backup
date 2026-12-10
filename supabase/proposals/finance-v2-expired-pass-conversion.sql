-- Finance V2 complimentary-to-paid conversion evidence (rollback-only).
-- Phase 1 converts only after the entire free period has ended, without erasing
-- any grant, trial history, or publication. Active passes continue to work.
-- Active, revoked, unstarted or ambiguous grants require separate review.
create function private.finance_v2_expired_pass_anchor(p_project uuid,p_actor uuid,p_at timestamptz) returns jsonb
language sql stable set search_path='' as $$
 with candidates as (
 select c.pass_id,c.account_id,c.project_id,c.package_id,c.claimed_at,v.id as version_id,
        min(t.starts_at) as first_start,max(t.expires_at) as last_expiry,
        count(*) filter(where t.kind='activation') as activation_count,
        jsonb_agg(jsonb_build_object('id',t.id,'kind',t.kind,'starts_at',t.starts_at,'expires_at',t.expires_at,'duration_hours',t.duration_hours) order by t.starts_at,t.id) as periods
 from private.commercial_test_access_claims c
 join private.commercial_test_access_bindings b on (b.account_id,b.project_id,b.package_id)=(c.account_id,c.project_id,c.package_id)
 join private.commercial_test_access_passes a on a.id=c.pass_id and (a.allowed_package is null or a.allowed_package=c.package_id)
 join private.commercial_test_access_periods t on t.pass_id=c.pass_id
 join public.site_projects p on p.id=c.project_id and p.owner_user_id=c.account_id
 join public.site_publications pub on pub.project_id=p.id and pub.owner_user_id=c.account_id
 join public.site_versions v on v.id=pub.version_id and v.project_id=p.id and v.owner_user_id=c.account_id and v.package_id=c.package_id
 join auth.users u on u.id=c.account_id and u.email_confirmed_at is not null
 where p_at is not null and isfinite(p_at) and c.account_id=p_actor and c.project_id=p_project
 and c.package_id in ('tpl_biostudio_v1','tpl_skillbridge_education_v1')
 and c.claimed_at<=p_at and lower(btrim(u.email))=a.recipient_email
 and (u.banned_until is null or u.banned_until<=p_at)
 and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)
 and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id)
 and private.test_checkout_state(p_project,p_actor,p_at)='complimentary'
 and private.site_legal_public_access_allowed(p_project) and private.site_legal_version_access_allowed(p_project,v.id)
 and not exists(select 1 from private.commercial_test_access_claims x where x.account_id=p_actor and x.pass_id<>c.pass_id)
 and not exists(select 1 from private.commercial_test_access_passes x where x.recipient_email=a.recipient_email and x.id<>a.id and (x.claim_by is null or x.claim_by>p_at) and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=x.id))
 and not exists(select 1 from private.finance_v2_orders o join private.finance_v2_settlements s on s.order_id=o.id where o.account_id=p_actor)
 group by c.pass_id,c.account_id,c.project_id,c.package_id,c.claimed_at,v.id
 having count(*) filter(where t.kind='activation')=1 and max(t.expires_at)<=p_at and min(t.starts_at)>=c.claimed_at
 )
 select case when count(*)=1 then (jsonb_agg(to_jsonb(candidates)))->0 else null end from candidates
$$;
revoke all on function private.finance_v2_expired_pass_anchor(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;
-- Private snapshot binds the exact historical grant to an order. No entitlement
-- is issued here. Future settlement must compare again under account/email lock.
create table private.finance_v2_pass_conversion_bindings(
 order_id uuid primary key references private.finance_v2_orders(id),
 pass_id uuid not null references private.commercial_test_access_passes(id),
 account_id uuid not null,project_id uuid not null,anchor jsonb not null,
 bound_at timestamptz not null default clock_timestamp()
);
alter table private.finance_v2_pass_conversion_bindings enable row level security;
revoke all on private.finance_v2_pass_conversion_bindings from public,anon,authenticated,service_role;
create trigger finance_v2_pass_conversion_immutable before update or delete on private.finance_v2_pass_conversion_bindings for each row execute function private.finance_v2_refund_immutable();
create function private.finance_v2_bind_expired_pass(p_order uuid,p_actor uuid) returns jsonb
language plpgsql set search_path='' as $$
declare o private.finance_v2_orders%rowtype; v jsonb; b private.finance_v2_pass_conversion_bindings%rowtype; email_key text;
begin
 if p_actor is null then raise exception 'finance_v2_actor_required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into o from private.finance_v2_orders where id=p_order and account_id=p_actor for update;
 if not found or o.status<>'reserved' or o.payment_mode<>'test' then raise exception 'finance_v2_pass_order_unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select lower(btrim(email)) into email_key from auth.users where id=p_actor and email_confirmed_at is not null;
 if email_key is null then raise exception 'finance_v2_pass_review_required' using errcode='55000';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-access-email:'||email_key,0));
 perform private.commercial_test_assert_new_intent(p_actor,o.project_id,null);
 v:=private.finance_v2_expired_pass_anchor(o.project_id,p_actor,clock_timestamp());
 if v is null or v->>'package_id' is distinct from o.package_id or not exists(select 1 from public.site_drafts d where d.id=o.draft_id and d.project_id=o.project_id and d.owner_user_id=p_actor and d.package_id=o.package_id and d.revision=o.draft_revision)
 then raise exception 'finance_v2_pass_review_required' using errcode='55000';end if;
 select * into b from private.finance_v2_pass_conversion_bindings where order_id=o.id;
 if found then
  if b.anchor is distinct from v then raise exception 'finance_v2_pass_evidence_changed' using errcode='55000';end if;
  return b.anchor;
 end if;
 if exists(select 1 from private.finance_v2_provider_orders where order_id=o.id) then raise exception 'finance_v2_pass_bind_before_provider' using errcode='55000';end if;
 insert into private.finance_v2_pass_conversion_bindings(order_id,pass_id,account_id,project_id,anchor)
 values(o.id,(v->>'pass_id')::uuid,p_actor,o.project_id,v);
 return v;
end $$;
revoke all on function private.finance_v2_bind_expired_pass(uuid,uuid) from public,anon,authenticated,service_role;
-- No integration or release changes in this proposal. In the integrated version,
-- freeze before provider claim, revalidate at claim/resume/fulfillment, insert
-- billing mirror only if absent, preserve original version, and start paid time
-- at verified fulfillment. Never convert a still-active pass in this phase.
