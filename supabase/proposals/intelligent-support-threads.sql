-- Phase 03 proposal only. Do not install until environment-specific approval and validation.
begin;
alter table private.site_customer_support_settings add column threads_enabled boolean not null default false;
create table private.site_support_thread_messages (
 id bigint generated always as identity primary key,
 ticket_id uuid not null references private.site_customer_support_tickets(id) on delete cascade,
 actor_user_id uuid references auth.users(id) on delete set null,
 sender text not null check(sender in ('customer','owner')),
 request_key uuid not null,
 body text not null check(char_length(body) between 1 and 4000),
 reopen_requested boolean not null default false,
 created_at timestamptz not null default statement_timestamp(),
 unique(ticket_id,actor_user_id,request_key)
);
create index site_support_thread_messages_ticket on private.site_support_thread_messages(ticket_id,id desc);
create table private.site_support_thread_limits (
 actor_user_id uuid not null references auth.users(id) on delete cascade,
 window_started_at timestamptz not null,
 request_count integer not null check(request_count between 1 and 100),
 primary key(actor_user_id,window_started_at)
);
alter table private.site_support_thread_messages enable row level security;
alter table private.site_support_thread_limits enable row level security;
create policy site_support_thread_messages_deny on private.site_support_thread_messages for all to public using(false) with check(false);
create policy site_support_thread_limits_deny on private.site_support_thread_limits for all to public using(false) with check(false);
revoke all on private.site_support_thread_messages,private.site_support_thread_limits from public,anon,authenticated,service_role;
revoke all on sequence private.site_support_thread_messages_id_seq from public,anon,authenticated,service_role;

create function private.require_support_threads() returns void language plpgsql stable security definer set search_path='' as $$
begin
 perform private.require_site_customer_support_enabled();
 if not exists(select 1 from private.site_customer_support_settings s where s.singleton and s.threads_enabled) then
  raise exception 'support_threads_disabled' using errcode='55000';
 end if;
end $$;
revoke all on function private.require_support_threads() from public,anon,authenticated,service_role;

create function private.support_thread_access(p_ticket uuid,p_as_owner boolean)
returns private.site_customer_support_tickets language plpgsql security definer set search_path='' as $$
declare t private.site_customer_support_tickets%rowtype;
begin
 if auth.uid() is null or p_as_owner is null then raise exception 'support_thread_access_denied' using errcode='42501';end if;
 perform private.require_support_threads();
 if p_as_owner then perform private.require_site_customer_support_owner();
 elsif not coalesce(private.is_active_account(),false) then raise exception 'support_thread_access_denied' using errcode='42501';end if;
 select * into t from private.site_customer_support_tickets s
 where s.id=p_ticket and (p_as_owner or s.owner_user_id=auth.uid())
 -- Testing001 has legacy refund-linked tickets; the production baseline may not have this column.
 and (to_jsonb(s)->>'test_refund_payment_id') is null;
 if not found then raise exception 'support_thread_unavailable' using errcode='42501';end if;
 return t;
end $$;
revoke all on function private.support_thread_access(uuid,boolean) from public,anon,authenticated,service_role;

create function private.read_support_thread(p_ticket uuid,p_as_owner boolean,p_before bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t private.site_customer_support_tickets%rowtype; items jsonb; cursor_id text; more boolean;
begin
 t:=private.support_thread_access(p_ticket,p_as_owner);
 if p_before is not null and p_before<=0 then raise exception 'support_thread_invalid_cursor' using errcode='22023';end if;
 with recent as (
  select m.id,m.sender,m.body,m.created_at from private.site_support_thread_messages m
   where m.ticket_id=t.id and (p_before is null or m.id<p_before)
   order by m.id desc limit 51
 ), page as (select * from recent order by id desc limit 50)
 select coalesce(jsonb_agg(jsonb_build_object('id',id::text,'sender',sender,'body',body,'created_at',created_at) order by id),'[]'::jsonb),
   min(id)::text,(select count(*)>50 from recent) into items,cursor_id,more from page;
 return jsonb_build_object('ticket_id',t.id,'subject',t.subject,'original',t.message,'original_at',t.created_at,
 'status',t.status,'resolution_at',t.resolved_at,'messages',items,'next_before',case when more then cursor_id else null end);
end $$;
revoke all on function private.read_support_thread(uuid,boolean,bigint) from public,anon,authenticated,service_role;
grant execute on function private.read_support_thread(uuid,boolean,bigint) to authenticated;

create function private.send_support_thread_message(p_ticket uuid,p_as_owner boolean,p_request_key uuid,p_body text,p_reopen boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t private.site_customer_support_tickets%rowtype; actor uuid:=auth.uid(); target uuid;
 prior private.site_support_thread_messages%rowtype; clean text:=btrim(coalesce(p_body,'')); sender_kind text;
 message_id bigint; next_status text; ts timestamptz:=statement_timestamp(); max_requests integer; counted integer;
begin
 if p_request_key is null or p_reopen is null or char_length(clean) not between 1 and 4000 then raise exception 'support_thread_invalid_message' using errcode='22023';end if;
 t:=private.support_thread_access(p_ticket,p_as_owner); target:=t.owner_user_id;
 -- Serialize with account deletion, in stable order across both participants.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(least(actor,target)::text,0));
 if actor<>target then perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(greatest(actor,target)::text,0));end if;
 if not coalesce(private.is_active_account_for_write(),false) then raise exception 'support_thread_access_denied' using errcode='42501';end if;
 t:=private.support_thread_access(p_ticket,p_as_owner);
 select * into t from private.site_customer_support_tickets s where s.id=p_ticket and s.owner_user_id=target
   and (to_jsonb(s)->>'test_refund_payment_id') is null for update;
 if not found or not exists(select 1 from auth.users u where u.id=target
   and (u.banned_until is null or u.banned_until<=now())
   and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
   and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id))
 then raise exception 'support_thread_unavailable' using errcode='42501';end if;
 sender_kind:=case when p_as_owner then 'owner' else 'customer' end;
 select * into prior from private.site_support_thread_messages m where m.ticket_id=t.id and m.actor_user_id=actor and m.request_key=p_request_key;
 if found then
  if prior.body<>clean or prior.sender<>sender_kind or prior.reopen_requested<>p_reopen then raise exception 'support_thread_request_conflict' using errcode='22023';end if;
  return jsonb_build_object('ticket_id',t.id,'message_id',prior.id::text,'status',t.status);
 end if;
 next_status:=t.status;
 if p_as_owner then
  if p_reopen or t.status in ('resolved','closed') then raise exception 'support_thread_status_changed' using errcode='55000';end if;
 elsif t.status in ('resolved','closed') then
  if not p_reopen then raise exception 'support_thread_reopen_required' using errcode='55000';end if;
  next_status:='in_progress';
 elsif p_reopen then raise exception 'support_thread_status_changed' using errcode='55000';
 end if;
 max_requests:=case when p_as_owner then 100 else 20 end;
 insert into private.site_support_thread_limits as l(actor_user_id,window_started_at,request_count)
 values(actor,date_trunc('hour',ts),1)
 on conflict(actor_user_id,window_started_at) do update set request_count=l.request_count+1
 where l.request_count<max_requests returning request_count into counted;
 if not found then raise exception 'support_thread_rate_limited' using errcode='P0001';end if;
 insert into private.site_support_thread_messages(ticket_id,actor_user_id,sender,request_key,body,reopen_requested)
 values(t.id,actor,sender_kind,p_request_key,clean,p_reopen) returning id into message_id;
 update private.site_customer_support_tickets s set updated_at=ts,status=next_status,
 resolved_at=case when next_status in ('resolved','closed') then t.resolved_at else null end where s.id=t.id;
 if next_status<>t.status then
  insert into private.site_customer_support_ticket_events(ticket_id,actor_user_id,event_type,previous_status,new_status,created_at)
  values(t.id,actor,'status_changed',t.status,next_status,ts);
 end if;
 return jsonb_build_object('ticket_id',t.id,'message_id',message_id::text,'status',next_status);
end $$;
revoke all on function private.send_support_thread_message(uuid,boolean,uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function private.send_support_thread_message(uuid,boolean,uuid,text,boolean) to authenticated;

create function private.list_support_thread_activity() returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 perform private.require_support_threads();
 perform private.require_site_customer_support_owner();
 select coalesce(jsonb_agg(to_jsonb(x) order by x.last_message_at desc,x.ticket_id),'[]'::jsonb) into result
 from (select t.id as ticket_id,t.subject,t.status,m.sender as last_sender,m.created_at as last_message_at
 from private.site_customer_support_tickets t
 join lateral(select s.sender,s.created_at from private.site_support_thread_messages s where s.ticket_id=t.id order by s.id desc limit 1) m on true
 where (to_jsonb(t)->>'test_refund_payment_id') is null
 order by m.created_at desc,t.id limit 30) x;
 return result;
end $$;
revoke all on function private.list_support_thread_activity() from public,anon,authenticated,service_role;
grant execute on function private.list_support_thread_activity() to authenticated;

create function public.read_support_thread(p_ticket uuid,p_as_owner boolean default false,p_before bigint default null)
returns jsonb language sql security invoker set search_path='' as $$select private.read_support_thread(p_ticket,p_as_owner,p_before)$$;
create function public.send_support_thread_message(p_ticket uuid,p_as_owner boolean,p_request_key uuid,p_body text,p_reopen boolean default false)
returns jsonb language sql security invoker set search_path='' as $$select private.send_support_thread_message(p_ticket,p_as_owner,p_request_key,p_body,p_reopen)$$;
create function public.list_support_thread_activity()
returns jsonb language sql security invoker set search_path='' as $$select private.list_support_thread_activity()$$;
revoke all on function public.read_support_thread(uuid,boolean,bigint),public.send_support_thread_message(uuid,boolean,uuid,text,boolean),public.list_support_thread_activity() from public,anon,authenticated,service_role;
grant execute on function public.read_support_thread(uuid,boolean,bigint),public.send_support_thread_message(uuid,boolean,uuid,text,boolean),public.list_support_thread_activity() to authenticated;
commit;
