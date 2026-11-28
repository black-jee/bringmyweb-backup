-- PROPOSAL ONLY — do not apply to Testing001 or Production without explicit approval.
-- Public website reviews are private until the BHAVISHYA owner approves them.
-- Public visitors can submit; anonymous reads return approved reviews only.
-- BHAVISHYA moderation requires the existing platform-owner AAL2 boundary.

create table private.site_customer_reviews (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.site_projects(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  site_slug_snapshot text not null,
  author_name text not null check (char_length(author_name) between 1 and 80),
  author_email text not null check (char_length(author_email) between 5 and 254),
  rating smallint not null check (rating between 1 and 5),
  review_text text not null check (char_length(review_text) between 5 and 2000),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default statement_timestamp(),
  moderated_at timestamptz,
  moderated_by uuid references auth.users(id) on delete set null,
  constraint site_customer_reviews_moderation_state_check
    check ((status = 'pending') = (moderated_at is null))
);
create index site_customer_reviews_inbox_idx
  on private.site_customer_reviews(status, created_at desc, id desc);
create index site_customer_reviews_project_idx
  on private.site_customer_reviews(project_id, status, created_at desc);

create table private.site_customer_review_rate_limits (
  project_id uuid not null references public.site_projects(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count between 1 and 5),
  primary key(project_id, window_started_at)
);
alter table private.site_customer_reviews enable row level security;
alter table private.site_customer_review_rate_limits enable row level security;
create policy site_customer_reviews_deny_direct_access on private.site_customer_reviews
  for all to public using (false) with check (false);
create policy site_customer_review_limits_deny_direct_access on private.site_customer_review_rate_limits
  for all to public using (false) with check (false);
revoke all on table private.site_customer_reviews, private.site_customer_review_rate_limits
  from public, anon, authenticated, service_role;
grant usage on schema private to anon, authenticated;

create or replace function private.submit_site_customer_review(
  p_slug text, p_author_name text, p_author_email text, p_rating integer, p_review_text text
) returns uuid
language plpgsql volatile security definer set search_path = ''
as $function$
declare
  v_project_id uuid;
  v_owner_user_id uuid;
  v_id uuid;
  v_name text := btrim(coalesce(p_author_name,''));
  v_email text := lower(btrim(coalesce(p_author_email,'')));
  v_review text := btrim(coalesce(p_review_text,''));
  v_window timestamptz := date_trunc('minute', statement_timestamp());
  v_count integer;
begin
  if p_slug is null or char_length(btrim(p_slug)) not between 3 and 80
     or char_length(v_name) not between 1 and 80
     or char_length(v_email) not between 5 and 254
     or v_email !~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
     or p_rating not between 1 and 5
     or char_length(v_review) not between 5 and 2000 then
    raise exception 'site_review_invalid' using errcode = '22023';
  end if;
  select project.id, project.owner_user_id into v_project_id, v_owner_user_id
    from public.site_projects project
    join public.site_publications publication
      on publication.project_id = project.id and publication.is_published = true
    join public.site_versions version
      on version.id = publication.version_id and version.project_id = project.id
   where project.slug = lower(btrim(p_slug)) and project.status = 'published'
   limit 1;
  if v_project_id is null then
    raise exception 'site_not_available' using errcode = 'P0002';
  end if;
  delete from private.site_customer_review_rate_limits limits
   where limits.window_started_at < v_window - interval '1 day';
  insert into private.site_customer_review_rate_limits as limits(project_id,window_started_at,request_count)
  values(v_project_id,v_window,1)
  on conflict(project_id,window_started_at)
  do update set request_count = limits.request_count + 1
  where limits.request_count < 5
  returning request_count into v_count;
  if v_count is null then
    raise exception 'site_review_rate_limited' using errcode = 'P0001';
  end if;
  insert into private.site_customer_reviews(project_id,owner_user_id,site_slug_snapshot,author_name,author_email,rating,review_text)
  values(v_project_id,v_owner_user_id,lower(btrim(p_slug)),v_name,v_email,p_rating,v_review)
  returning id into v_id;
  return v_id;
end;
$function$;
revoke all on function private.submit_site_customer_review(text,text,text,integer,text)
  from public, anon, authenticated, service_role;
grant execute on function private.submit_site_customer_review(text,text,text,integer,text) to anon, authenticated;

create or replace function public.submit_site_review(
  p_slug text, p_author_name text, p_author_email text, p_rating integer, p_review_text text
) returns uuid language sql security invoker set search_path = 'public','pg_temp'
as $function$ select private.submit_site_customer_review(p_slug,p_author_name,p_author_email,p_rating,p_review_text) $function$;
revoke all on function public.submit_site_review(text,text,text,integer,text) from public;
grant execute on function public.submit_site_review(text,text,text,integer,text) to anon, authenticated;

create or replace function public.list_public_site_reviews(p_slug text, p_limit integer default 20)
returns table(author_name text,rating integer,review_text text,created_at timestamptz)
language sql stable security definer set search_path = ''
as $function$
  select review.author_name, review.rating::integer, review.review_text, review.created_at
    from private.site_customer_reviews review
    join public.site_projects project on project.id = review.project_id
    join public.site_publications publication on publication.project_id = project.id and publication.is_published = true
   where project.slug = lower(btrim(p_slug)) and project.status = 'published'
     and review.status = 'approved'
     and p_limit between 1 and 50
   order by review.created_at desc, review.id desc limit p_limit
$function$;
revoke all on function public.list_public_site_reviews(text,integer) from public;
grant execute on function public.list_public_site_reviews(text,integer) to anon, authenticated;

create or replace function private.require_site_review_moderator()
returns void language plpgsql volatile security definer set search_path = ''
as $function$
begin
  if auth.uid() is null
     or not coalesce((select private.is_platform_owner_aal2()),false)
     or not coalesce((select private.is_active_account()),false) then
    raise exception 'Owner access required' using errcode = '42501';
  end if;
end;
$function$;
revoke all on function private.require_site_review_moderator() from public, anon, authenticated, service_role;
grant execute on function private.require_site_review_moderator() to authenticated;

create or replace function public.list_site_customer_reviews(p_status text default 'pending', p_limit integer default 50)
returns table(review_id uuid,project_name text,site_slug text,author_name text,author_email text,rating integer,review_text text,status text,created_at timestamptz)
language plpgsql volatile security definer set search_path = ''
as $function$
begin
  perform private.require_site_review_moderator();
  if p_status not in ('pending','approved','rejected','all') or p_limit not between 1 and 100 then
    raise exception 'site_review_filter_invalid' using errcode = '22023';
  end if;
  return query
  select r.id,p.name,r.site_slug_snapshot,r.author_name,r.author_email,r.rating::integer,r.review_text,r.status,r.created_at
    from private.site_customer_reviews r join public.site_projects p on p.id=r.project_id
   where p_status='all' or r.status=p_status
   order by r.created_at desc,r.id desc limit p_limit;
end;
$function$;
revoke all on function public.list_site_customer_reviews(text,integer) from public, anon;
grant execute on function public.list_site_customer_reviews(text,integer) to authenticated;

create or replace function public.moderate_site_customer_review(p_review_id uuid,p_status text)
returns boolean language plpgsql volatile security definer set search_path = ''
as $function$
begin
  perform private.require_site_review_moderator();
  if p_status not in ('approved','rejected') then
    raise exception 'site_review_status_invalid' using errcode = '22023';
  end if;
  update private.site_customer_reviews
     set status=p_status,moderated_at=statement_timestamp(),moderated_by=auth.uid()
   where id=p_review_id;
  return found;
end;
$function$;
revoke all on function public.moderate_site_customer_review(uuid,text) from public, anon;
grant execute on function public.moderate_site_customer_review(uuid,text) to authenticated;
