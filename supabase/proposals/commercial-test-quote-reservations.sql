-- Testing001 pre-checkout. Only unsubmitted reservations can be released here.
create table private.commercial_test_reservations (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references auth.users(id) on delete cascade,
  quote_id uuid not null references private.commercial_test_quotes(id) on delete cascade,
  request_id uuid not null,
  status text not null check (status in ('reserved','cancelled','expired')),
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  unique(account_id,request_id)
);
create unique index commercial_test_one_reservation on private.commercial_test_reservations(account_id)
  where status='reserved';
alter table private.commercial_test_reservations enable row level security;
revoke all on private.commercial_test_reservations from public,anon,authenticated,service_role;

create function public.commercial_test_reserve_quote(p_quote uuid,p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  snapshot private.commercial_test_quotes%rowtype;
  reservation private.commercial_test_reservations%rowtype;
  current_quote jsonb;
begin
  if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
  if p_request is null or p_quote is null then raise exception 'Missing quote or request'; end if;
  perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
  update private.commercial_test_reservations set status='expired'
    where account_id=actor and status='reserved' and expires_at<=clock_timestamp();
  select * into strict snapshot from private.commercial_test_quotes where id=p_quote and account_id=actor;
  select * into reservation from private.commercial_test_reservations where account_id=actor and request_id=p_request;
  if found then
    if reservation.quote_id<>p_quote then raise exception 'Request already used for a different quote'; end if;
  else
    if snapshot.expires_at<=clock_timestamp() then raise exception 'Refresh the expired quote'; end if;
    current_quote:=public.commercial_test_prepare_quote(snapshot.draft_id,snapshot.days);
    if (current_quote->>'quote_id')::uuid<>p_quote then raise exception 'Refresh the changed quote'; end if;
    select * into reservation from private.commercial_test_reservations where account_id=actor and status='reserved';
    if found then
      if reservation.quote_id<>p_quote then raise exception 'Release the existing reservation first'; end if;
      -- A second request key must never alias a cancelled and later recreated reservation.
      if reservation.request_id<>p_request then raise exception 'An existing reservation already holds this quote'; end if;
    else
      insert into private.commercial_test_reservations(account_id,quote_id,request_id,status,expires_at)
        values(actor,p_quote,p_request,'reserved',snapshot.expires_at) returning * into reservation;
    end if;
  end if;
  return jsonb_build_object('id',reservation.id,'quote_id',p_quote,'status',reservation.status,'expires_at',reservation.expires_at);
end $$;

create function public.commercial_test_my_reservation()
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',r.id,'quote_id',q.id,'days',q.days,'due_minor',q.due_minor,'expires_at',r.expires_at)
  from private.commercial_test_reservations r join private.commercial_test_quotes q on q.id=r.quote_id
  where r.account_id=auth.uid() and private.is_active_account_for_write() and r.status='reserved' and r.expires_at>statement_timestamp();
$$;
create function public.commercial_test_cancel_reservation(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
  if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
  update private.commercial_test_reservations set status='cancelled'
    where id=p_id and account_id=actor and status='reserved';
  return exists(select 1 from private.commercial_test_reservations where id=p_id and account_id=actor and status in ('cancelled','expired'));
end $$;
revoke all on function public.commercial_test_reserve_quote(uuid,uuid), public.commercial_test_my_reservation(),
 public.commercial_test_cancel_reservation(uuid) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_reserve_quote(uuid,uuid), public.commercial_test_my_reservation(),
 public.commercial_test_cancel_reservation(uuid) to authenticated;
