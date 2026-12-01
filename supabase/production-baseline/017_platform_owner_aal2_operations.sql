-- Production baseline draft 017: platform-owner AAL2 moderation and support operations.
-- Forward-only candidate; not a Supabase migration and not applied to any live project.
-- Customer-facing review/support APIs are in modules 014/015.
-- Operator APIs require a server-controlled profile role and a current AAL2 JWT.
-- User-editable metadata cannot grant platform-owner access.

begin;

create or replace function private.is_platform_owner_aal2()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid() is not null
     and auth.jwt() ->> 'aal' = 'aal2'
     and exists (
       select 1
         from public.profiles profile
        where profile.id = auth.uid()
          and profile.platform_role = 'owner'
     )
     and coalesce((select private.is_active_account()), false);
$function$;
revoke all on function private.is_platform_owner_aal2()
  from public, anon, service_role;
grant execute on function private.is_platform_owner_aal2()
  to authenticated;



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


create or replace function private.require_site_customer_support_owner()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $function$
begin
  perform private.require_site_customer_support_enabled();
  if auth.uid() is null
     or not coalesce((select private.is_platform_owner_aal2()), false)
     or not coalesce((select private.is_active_account()), false) then
    raise exception 'Owner access required' using errcode = '42501';
  end if;
end;
$function$;
revoke all on function private.require_site_customer_support_owner()
  from public, anon, authenticated, service_role;
grant execute on function private.require_site_customer_support_owner() to authenticated;



create or replace function private.list_site_customer_support_tickets(
  p_status text default null,
  p_limit integer default 50,
  p_before timestamptz default null
)
returns table(
  ticket_id uuid,
  customer_email text,
  project_name text,
  project_slug text,
  subject text,
  category text,
  status text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
begin
  perform private.require_site_customer_support_owner();
  if p_status is not null and p_status not in ('new', 'in_progress', 'resolved', 'closed') then
    raise exception 'support_ticket_invalid_status_filter' using errcode = '22023';
  end if;
  if p_limit is null or p_limit not between 1 and 100 then
    raise exception 'support_ticket_invalid_limit' using errcode = '22023';
  end if;
  return query
    select ticket.id, account.email::text, ticket.project_name_snapshot,
           ticket.project_slug_snapshot, ticket.subject, ticket.category,
           ticket.status, ticket.created_at, ticket.updated_at
      from private.site_customer_support_tickets ticket
      join auth.users account on account.id = ticket.owner_user_id
     where (p_status is null or ticket.status = p_status)
       and (p_before is null or ticket.created_at < p_before)
     order by ticket.created_at desc, ticket.id desc
     limit p_limit;
end;
$function$;
revoke all on function private.list_site_customer_support_tickets(text,integer,timestamptz)
  from public, anon, authenticated, service_role;
grant execute on function private.list_site_customer_support_tickets(text,integer,timestamptz)
  to authenticated;

create or replace function private.get_site_customer_support_ticket(p_ticket_id uuid)
returns table(
  ticket_id uuid,
  customer_email text,
  project_name text,
  project_slug text,
  subject text,
  category text,
  message text,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  resolved_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
begin
  perform private.require_site_customer_support_owner();
  return query
    select ticket.id, account.email::text, ticket.project_name_snapshot,
           ticket.project_slug_snapshot, ticket.subject, ticket.category,
           ticket.message, ticket.status, ticket.created_at, ticket.updated_at,
           ticket.resolved_at
      from private.site_customer_support_tickets ticket
      join auth.users account on account.id = ticket.owner_user_id
     where ticket.id = p_ticket_id;
  if not found then
    raise exception 'support_ticket_not_found' using errcode = 'P0002';
  end if;
end;
$function$;
revoke all on function private.get_site_customer_support_ticket(uuid)
  from public, anon, authenticated, service_role;
grant execute on function private.get_site_customer_support_ticket(uuid)
  to authenticated;

create or replace function private.list_site_customer_support_internal_notes(p_ticket_id uuid)
returns table(note_id bigint, author_email text, note text, created_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
begin
  perform private.require_site_customer_support_owner();
  if not exists (
    select 1 from private.site_customer_support_tickets ticket where ticket.id = p_ticket_id
  ) then
    raise exception 'support_ticket_not_found' using errcode = 'P0002';
  end if;
  return query
    select note.id, account.email::text, note.note, note.created_at
      from private.site_customer_support_internal_notes note
      left join auth.users account on account.id = note.author_user_id
     where note.ticket_id = p_ticket_id
     order by note.created_at, note.id;
end;
$function$;
revoke all on function private.list_site_customer_support_internal_notes(uuid)
  from public, anon, authenticated, service_role;
grant execute on function private.list_site_customer_support_internal_notes(uuid)
  to authenticated;

create or replace function private.add_site_customer_support_internal_note(
  p_ticket_id uuid,
  p_note text
)
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_note text := btrim(coalesce(p_note, ''));
  v_note_id bigint;
begin
  perform private.require_site_customer_support_owner();
  if char_length(v_note) not between 1 and 2000 then
    raise exception 'support_note_invalid' using errcode = '22023';
  end if;
  if not exists (
    select 1 from private.site_customer_support_tickets ticket where ticket.id = p_ticket_id
  ) then
    raise exception 'support_ticket_not_found' using errcode = 'P0002';
  end if;
  insert into private.site_customer_support_internal_notes(ticket_id, author_user_id, note)
  values (p_ticket_id, auth.uid(), v_note)
  returning id into v_note_id;
  return v_note_id;
end;
$function$;
revoke all on function private.add_site_customer_support_internal_note(uuid,text)
  from public, anon, authenticated, service_role;
grant execute on function private.add_site_customer_support_internal_note(uuid,text)
  to authenticated;

create or replace function private.update_site_customer_support_ticket_status(
  p_ticket_id uuid,
  p_status text
)
returns table(ticket_id uuid, status text, updated_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_ticket private.site_customer_support_tickets%rowtype;
  v_now timestamptz := statement_timestamp();
begin
  perform private.require_site_customer_support_owner();
  if p_status is null or p_status not in ('new', 'in_progress', 'resolved', 'closed') then
    raise exception 'support_ticket_invalid_status' using errcode = '22023';
  end if;
  select * into v_ticket
    from private.site_customer_support_tickets ticket
   where ticket.id = p_ticket_id
   for update;
  if not found then
    raise exception 'support_ticket_not_found' using errcode = 'P0002';
  end if;
  if v_ticket.status = p_status then
    return query select v_ticket.id, v_ticket.status, v_ticket.updated_at;
    return;
  end if;
  if (v_ticket.status in ('resolved', 'closed') and p_status <> 'in_progress')
     or (v_ticket.status = 'new' and p_status not in ('in_progress', 'resolved', 'closed'))
     or (v_ticket.status = 'in_progress' and p_status not in ('new', 'resolved', 'closed')) then
    raise exception 'support_ticket_invalid_transition' using errcode = '22023';
  end if;

  update private.site_customer_support_tickets ticket
     set status = p_status,
         updated_at = v_now,
         resolved_at = case when p_status in ('resolved', 'closed') then v_now else null end
   where ticket.id = p_ticket_id;

  insert into private.site_customer_support_ticket_events(
    ticket_id, actor_user_id, event_type, previous_status, new_status, created_at
  ) values (
    p_ticket_id, auth.uid(), 'status_changed', v_ticket.status, p_status, v_now
  );

  return query select p_ticket_id, p_status, v_now;
end;
$function$;
revoke all on function private.update_site_customer_support_ticket_status(uuid,text)
  from public, anon, authenticated, service_role;
grant execute on function private.update_site_customer_support_ticket_status(uuid,text)
  to authenticated;



create or replace function public.list_site_customer_support_tickets(
  p_status text default null,
  p_limit integer default 50,
  p_before timestamptz default null
)
returns table(ticket_id uuid, customer_email text, project_name text, project_slug text, subject text, category text, status text, created_at timestamptz, updated_at timestamptz)
language sql
volatile
security invoker
set search_path = ''
as $function$
  select * from private.list_site_customer_support_tickets(p_status, p_limit, p_before)
$function$;
revoke all on function public.list_site_customer_support_tickets(text,integer,timestamptz) from public, anon;
grant execute on function public.list_site_customer_support_tickets(text,integer,timestamptz) to authenticated;

create or replace function public.get_site_customer_support_ticket(p_ticket_id uuid)
returns table(ticket_id uuid, customer_email text, project_name text, project_slug text, subject text, category text, message text, status text, created_at timestamptz, updated_at timestamptz, resolved_at timestamptz)
language sql
volatile
security invoker
set search_path = ''
as $function$
  select * from private.get_site_customer_support_ticket(p_ticket_id)
$function$;
revoke all on function public.get_site_customer_support_ticket(uuid) from public, anon;
grant execute on function public.get_site_customer_support_ticket(uuid) to authenticated;

create or replace function public.list_site_customer_support_internal_notes(p_ticket_id uuid)
returns table(note_id bigint, author_email text, note text, created_at timestamptz)
language sql
volatile
security invoker
set search_path = ''
as $function$
  select * from private.list_site_customer_support_internal_notes(p_ticket_id)
$function$;
revoke all on function public.list_site_customer_support_internal_notes(uuid) from public, anon;
grant execute on function public.list_site_customer_support_internal_notes(uuid) to authenticated;

create or replace function public.add_site_customer_support_internal_note(p_ticket_id uuid, p_note text)
returns bigint
language sql
volatile
security invoker
set search_path = ''
as $function$
  select private.add_site_customer_support_internal_note(p_ticket_id, p_note)
$function$;
revoke all on function public.add_site_customer_support_internal_note(uuid,text) from public, anon;
grant execute on function public.add_site_customer_support_internal_note(uuid,text) to authenticated;

create or replace function public.update_site_customer_support_ticket_status(p_ticket_id uuid, p_status text)
returns table(ticket_id uuid, status text, updated_at timestamptz)
language sql
volatile
security invoker
set search_path = ''
as $function$
  select * from private.update_site_customer_support_ticket_status(p_ticket_id, p_status)
$function$;
revoke all on function public.update_site_customer_support_ticket_status(uuid,text) from public, anon;
grant execute on function public.update_site_customer_support_ticket_status(uuid,text) to authenticated;

comment on table private.site_customer_support_tickets is
  'Private authenticated customer Help & Feedback submissions. Customers see only their own tickets; platform owner inbox requires active AAL2.';
comment on table private.site_customer_support_internal_notes is
  'Private BHAVISHYA-only internal notes. Never exposed through customer ticket RPCs.';


commit;
