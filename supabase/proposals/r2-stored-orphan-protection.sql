-- REVIEW ONLY: reference-safe stored-orphan quarantine and recovery.
-- Do not activate or apply to Production. No external deletion in this SQL.
begin;
alter table private.site_r2_asset_reservations add column stored_at timestamptz;
-- Legacy stored rows with unknown receipt time remain ineligible, never backdate.
create function private.stamp_site_r2_stored_at() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.state='stored' then
  if tg_op='INSERT' then new.stored_at:=statement_timestamp();
  elsif old.state<>'stored' then new.stored_at:=statement_timestamp();
  end if;
 end if;
 return new;
end $$;
revoke all on function private.stamp_site_r2_stored_at() from public,anon,authenticated,service_role;
create trigger stamp_site_r2_stored_at before insert or update of state on private.site_r2_asset_reservations
for each row execute function private.stamp_site_r2_stored_at();

-- Mirrors the application reference collector (case-insensitive assetId /
-- asset_id suffix and recursively decoded treeJson). NULL means uncertain:
-- never authorize orphan deletion on malformed or excessive documents.
create function private.site_r2_document_refs(p_doc jsonb,p_depth integer default 0)
returns text[] language plpgsql immutable set search_path='' as $$
declare ids text[]:='{}'; sub text[]; item record; child jsonb; value text;
begin
 if p_doc is null or p_depth is null or p_depth<0 or p_depth>32
  or octet_length(p_doc::text)>2097152 then return null; end if;
 if jsonb_typeof(p_doc)='object' then
  for item in select e.key,e.value from jsonb_each(p_doc) e loop
   child:=item.value;
   if item.key~*'asset_?id$' and jsonb_typeof(child)='string' then
    value:=child#>>'{}';
    if left(value,7)='ast_r2_' then
     if value !~ '^ast_r2_[A-Za-z0-9_-]{8,58}$' then return null; end if;
     ids:=array_append(ids,value);
    end if;
   elsif item.key='treeJson' and jsonb_typeof(child)='string' then
    begin child:=(child#>>'{}')::jsonb; exception when others then return null; end;
    sub:=private.site_r2_document_refs(child,p_depth+1);
    if sub is null then return null; end if;
    ids:=ids||sub;
   elsif jsonb_typeof(child) in ('object','array') then
    sub:=private.site_r2_document_refs(child,p_depth+1);
    if sub is null then return null; end if;
    ids:=ids||sub;
   end if;
   if cardinality(ids)>1000 then return null; end if;
  end loop;
 elsif jsonb_typeof(p_doc)='array' then
  for child in select e.value from jsonb_array_elements(p_doc) e loop
   sub:=private.site_r2_document_refs(child,p_depth+1);
   if sub is null then return null; end if;
   ids:=ids||sub;
   if cardinality(ids)>1000 then return null; end if;
  end loop;
 end if;
 return array(select distinct x from unnest(ids) x order by x);
end $$;
revoke all on function private.site_r2_document_refs(jsonb,integer) from public,anon,authenticated,service_role;

-- Cover both mutable drafts and every retained immutable version, not only
-- the current publication. The database trigger also covers trusted payment
-- finalizers and any future table writer; no browser-supplied ownership trust.
create function private.guard_site_r2_document_refs() returns trigger
language plpgsql security definer set search_path='' as $$
declare ids text[]; asset text;
begin
 ids:=private.site_r2_document_refs(new.document);
 if ids is null then raise exception 'site_r2_reference_document_uncertain' using errcode='22023'; end if;
 if cardinality(ids)=0 then return new; end if;
 if current_setting('transaction_isolation')<>'read committed' then
  raise exception 'site_r2_reference_isolation_required' using errcode='40001'; end if;
 perform pg_advisory_xact_lock(hashtextextended('site-r2-document-v1:'||new.project_id::text,0));
 if not exists(select 1 from public.site_projects p where p.id=new.project_id and p.owner_user_id=new.owner_user_id) then
  raise exception 'site_r2_reference_unavailable' using errcode='42501'; end if;
 foreach asset in array ids loop
  perform 1 from private.site_r2_asset_reservations r
   where r.project_id=new.project_id and r.asset_id=asset and r.owner_user_id=new.owner_user_id
    and r.state='stored' and r.cleanup_claim is null for share;
  if not found then raise exception 'site_r2_reference_unavailable' using errcode='42501'; end if;
 end loop;
 return new;
end $$;
revoke all on function private.guard_site_r2_document_refs() from public,anon,authenticated,service_role;
create trigger guard_site_r2_draft_refs before insert or update of document,project_id,owner_user_id on public.site_drafts
 for each row execute function private.guard_site_r2_document_refs();
create trigger guard_site_r2_version_refs before insert or update of document,project_id,owner_user_id on public.site_versions
 for each row execute function private.guard_site_r2_document_refs();

-- Called only after the shared document lock. A raw substring is an additional
-- conservative protection for unknown string encodings, not authorization.
create function private.site_r2_reference_free(p_project uuid,p_asset text)
returns boolean language plpgsql volatile set search_path='' as $$
declare doc jsonb; ids text[];
begin
 if p_project is null or p_asset is null or p_asset !~ '^ast_r2_[A-Za-z0-9_-]{8,58}$' then return false; end if;
 for doc in select d.document from public.site_drafts d where d.project_id=p_project
  union all select v.document from public.site_versions v where v.project_id=p_project loop
  ids:=private.site_r2_document_refs(doc);
  if ids is null or p_asset=any(ids) or strpos(doc::text,p_asset)>0 then return false; end if;
 end loop;
 return true;
end $$;
revoke all on function private.site_r2_reference_free(uuid,text) from public,anon,authenticated,service_role;

-- Distinguish orphan quarantine from account-deletion quarantine.
-- FK keeps retry records bounded by the existing reservation registry.
create table private.site_r2_orphan_jobs (
 project_id uuid not null,
 asset_id text not null,
 last_attempt_at timestamptz not null,
 claim uuid,
 primary key(project_id,asset_id),
 foreign key(project_id,asset_id) references private.site_r2_asset_reservations(project_id,asset_id) on delete cascade
);
alter table private.site_r2_orphan_jobs enable row level security;
revoke all on private.site_r2_orphan_jobs from public,anon,authenticated,service_role;

create function public.list_site_r2_stored_orphans()
returns table(project_id uuid,asset_id text)
language plpgsql security definer set search_path='' as $$
begin
 if current_setting('role',true) is distinct from 'service_role' then raise exception 'service role required' using errcode='42501'; end if;
 return query
 with candidates as materialized (
  select r.project_id,r.asset_id,r.created_at,j.last_attempt_at
  from private.site_r2_asset_reservations r
  left join private.site_r2_orphan_jobs j on j.project_id=r.project_id and j.asset_id=r.asset_id
  where r.asset_id~'^ast_r2_[A-Za-z0-9_-]{8,58}$'
   and ((r.state='stored' and r.cleanup_claim is null and r.stored_at<=statement_timestamp()-interval '7 days')
    or (r.state='quarantined' and j.claim=r.cleanup_claim and j.claim is not null))
   and (j.last_attempt_at is null or j.last_attempt_at<=statement_timestamp()-case when j.claim is not null then interval '5 minutes' else interval '24 hours' end)
   and private.site_r2_account_available(r.owner_user_id)
   and exists(select 1 from public.site_projects p where p.id=r.project_id and p.owner_user_id=r.owner_user_id)
  order by j.last_attempt_at nulls first,r.created_at,r.project_id,r.asset_id limit 4 for update of r skip locked
 ), leased as (
  insert into private.site_r2_orphan_jobs as job(project_id,asset_id,last_attempt_at)
  select c.project_id,c.asset_id,statement_timestamp() from candidates c
  on conflict on constraint site_r2_orphan_jobs_pkey do update set last_attempt_at=excluded.last_attempt_at
  where job.last_attempt_at<=statement_timestamp()-case when job.claim is not null then interval '5 minutes' else interval '24 hours' end
  returning job.project_id,job.asset_id
 )
 select l.project_id,l.asset_id from leased l join candidates c on c.project_id=l.project_id and c.asset_id=l.asset_id
 order by c.last_attempt_at nulls first,c.created_at,c.project_id,c.asset_id;
end $$;

create function public.claim_site_r2_stored_orphan(p_project_id uuid,p_asset_id text)
returns uuid language plpgsql security definer set search_path='' as $$
declare owner_id uuid; r private.site_r2_asset_reservations%rowtype; job private.site_r2_orphan_jobs%rowtype; c uuid;
begin
 if current_setting('role',true) is distinct from 'service_role' then raise exception 'service role required' using errcode='42501'; end if;
 if p_project_id is null or p_asset_id is null or p_asset_id !~ '^ast_r2_[A-Za-z0-9_-]{8,58}$' or current_setting('transaction_isolation')<>'read committed' then return null; end if;
 select a.owner_user_id into owner_id from private.site_r2_asset_reservations a where a.project_id=p_project_id and a.asset_id=p_asset_id;
 if owner_id is null then return null; end if;
 perform pg_advisory_xact_lock(hashtextextended(owner_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-r2-budget-v1',0));
 perform pg_advisory_xact_lock(hashtextextended('site-r2-document-v1:'||p_project_id::text,0));
 if not private.site_r2_account_available(owner_id) or not exists(select 1 from public.site_projects p where p.id=p_project_id and p.owner_user_id=owner_id) then return null; end if;
 select a.* into r from private.site_r2_asset_reservations a where a.project_id=p_project_id and a.asset_id=p_asset_id and a.owner_user_id=owner_id for update;
 if not found then return null; end if;
 select j.* into job from private.site_r2_orphan_jobs j where j.project_id=p_project_id and j.asset_id=p_asset_id for update;
 if not found then return null; end if;
 if not private.site_r2_reference_free(p_project_id,p_asset_id) then return null; end if;
 if r.state='quarantined' and job.claim is not null and job.claim=r.cleanup_claim then return job.claim; end if;
 if r.state<>'stored' or r.cleanup_claim is not null or job.claim is not null or r.stored_at is null or r.stored_at>statement_timestamp()-interval '7 days' then return null; end if;
 c:=gen_random_uuid();
 update private.site_r2_asset_reservations set state='quarantined',cleanup_claim=c where project_id=p_project_id and asset_id=p_asset_id;
 update private.site_r2_orphan_jobs set claim=c where project_id=p_project_id and asset_id=p_asset_id;
 return c;
end $$;

-- The trusted Worker must reserve an operation before DELETE, then independently
-- budget and confirm HEAD absence. SQL cannot attest to provider results.
create function public.finalize_site_r2_stored_orphan(p_project_id uuid,p_asset_id text,p_claim uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare owner_id uuid;
begin
 if current_setting('role',true) is distinct from 'service_role' then raise exception 'service role required' using errcode='42501'; end if;
 if p_project_id is null or p_claim is null or p_asset_id is null or p_asset_id !~ '^ast_r2_[A-Za-z0-9_-]{8,58}$' or current_setting('transaction_isolation')<>'read committed' then return false; end if;
 select a.owner_user_id into owner_id from private.site_r2_asset_reservations a where a.project_id=p_project_id and a.asset_id=p_asset_id;
 if owner_id is null then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(owner_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-r2-budget-v1',0));
 perform pg_advisory_xact_lock(hashtextextended('site-r2-document-v1:'||p_project_id::text,0));
 if not exists(select 1 from private.site_r2_orphan_jobs j where j.project_id=p_project_id and j.asset_id=p_asset_id and j.claim=p_claim)
 or not private.site_r2_reference_free(p_project_id,p_asset_id) then return false; end if;
 return public.finalize_site_r2_cleanup(p_project_id,p_asset_id,p_claim);
end $$;
revoke all on function public.list_site_r2_stored_orphans() from public,anon,authenticated;
revoke all on function public.claim_site_r2_stored_orphan(uuid,text) from public,anon,authenticated;
revoke all on function public.finalize_site_r2_stored_orphan(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.list_site_r2_stored_orphans(),public.claim_site_r2_stored_orphan(uuid,text),public.finalize_site_r2_stored_orphan(uuid,text,uuid) to service_role;
commit;
