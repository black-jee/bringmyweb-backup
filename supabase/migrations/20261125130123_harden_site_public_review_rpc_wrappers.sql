-- Keep all SECURITY DEFINER review logic in the private schema.
-- Public PostgREST RPCs are SECURITY INVOKER wrappers only.

create or replace function private.list_public_site_reviews(
  p_slug text, p_limit integer default 20
)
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
revoke all on function private.list_public_site_reviews(text,integer) from public, anon, authenticated, service_role;
grant execute on function private.list_public_site_reviews(text,integer) to anon, authenticated;

create or replace function public.list_public_site_reviews(
  p_slug text, p_limit integer default 20
)
returns table(author_name text,rating integer,review_text text,created_at timestamptz)
language sql stable security invoker set search_path = 'public','pg_temp'
as $function$
  select * from private.list_public_site_reviews(p_slug,p_limit)
$function$;
revoke all on function public.list_public_site_reviews(text,integer) from public;
grant execute on function public.list_public_site_reviews(text,integer) to anon, authenticated;

create or replace function private.list_site_customer_reviews(
  p_status text default 'pending', p_limit integer default 50
)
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
revoke all on function private.list_site_customer_reviews(text,integer) from public, anon, authenticated, service_role;
grant execute on function private.list_site_customer_reviews(text,integer) to authenticated;

create or replace function public.list_site_customer_reviews(
  p_status text default 'pending', p_limit integer default 50
)
returns table(review_id uuid,project_name text,site_slug text,author_name text,author_email text,rating integer,review_text text,status text,created_at timestamptz)
language sql volatile security invoker set search_path = 'public','pg_temp'
as $function$
  select * from private.list_site_customer_reviews(p_status,p_limit)
$function$;
revoke all on function public.list_site_customer_reviews(text,integer) from public, anon;
grant execute on function public.list_site_customer_reviews(text,integer) to authenticated;

create or replace function private.moderate_site_customer_review(
  p_review_id uuid, p_status text
)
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
revoke all on function private.moderate_site_customer_review(uuid,text) from public, anon, authenticated, service_role;
grant execute on function private.moderate_site_customer_review(uuid,text) to authenticated;

create or replace function public.moderate_site_customer_review(
  p_review_id uuid, p_status text
)
returns boolean language sql volatile security invoker set search_path = 'public','pg_temp'
as $function$
  select private.moderate_site_customer_review(p_review_id,p_status)
$function$;
revoke all on function public.moderate_site_customer_review(uuid,text) from public, anon;
grant execute on function public.moderate_site_customer_review(uuid,text) to authenticated;
