-- Production baseline draft 008: service-role-only public asset proxy budgets.
-- Forward-only candidate; not a Supabase migration and not applied to any live project.
-- Depends only on the private schema from 001 and Supabase roles.

begin;

create table private.site_public_asset_budget_windows (
  window_started_at timestamptz not null,
  scope_kind text not null check (scope_kind in ('global', 'project')),
  scope_key text not null,
  request_count bigint not null default 0 check (request_count >= 0),
  bytes_reserved bigint not null default 0 check (bytes_reserved >= 0),
  updated_at timestamptz not null default pg_catalog.clock_timestamp(),
  primary key (window_started_at, scope_kind, scope_key),
  check (
    (scope_kind = 'global' and scope_key = '*')
    or
    (scope_kind = 'project' and scope_key ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')
  )
);

create index site_public_asset_budget_windows_retention_idx
  on private.site_public_asset_budget_windows (window_started_at);

alter table private.site_public_asset_budget_windows enable row level security;
alter table private.site_public_asset_budget_windows force row level security;
revoke all on table private.site_public_asset_budget_windows from public, anon, authenticated, service_role;

create or replace function public.reserve_site_public_asset_request_budget(
  p_project_id uuid,
  p_project_request_limit integer,
  p_global_request_limit integer
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_window timestamptz;
  v_global private.site_public_asset_budget_windows%rowtype;
  v_project private.site_public_asset_budget_windows%rowtype;
begin
  if p_project_id is null
     or p_project_request_limit is null or p_global_request_limit is null
     or p_project_request_limit < 1 or p_project_request_limit > 100000
     or p_global_request_limit < 1 or p_global_request_limit > 1000000 then
    raise exception 'invalid_site_public_asset_budget_parameters' using errcode = '22023';
  end if;

  v_window := pg_catalog.date_bin(interval '60 seconds', v_now, timestamptz 'epoch');

  insert into private.site_public_asset_budget_windows
    (window_started_at, scope_kind, scope_key)
  values (v_window, 'global', '*')
  on conflict do nothing;

  insert into private.site_public_asset_budget_windows
    (window_started_at, scope_kind, scope_key)
  values (v_window, 'project', p_project_id::text)
  on conflict do nothing;

  -- Always lock global first, then project, to preserve one lock order.
  select * into v_global
    from private.site_public_asset_budget_windows
   where window_started_at = v_window
     and scope_kind = 'global'
     and scope_key = '*'
   for update;

  select * into v_project
    from private.site_public_asset_budget_windows
   where window_started_at = v_window
     and scope_kind = 'project'
     and scope_key = p_project_id::text
   for update;

  -- Lock waits crossing a fixed-window boundary fail closed; the transaction
  -- rolls back both counter-row inserts and the Edge Function returns 503.
  if pg_catalog.date_bin(interval '60 seconds', pg_catalog.clock_timestamp(), timestamptz 'epoch') <> v_window then
    raise exception 'site_public_asset_budget_window_elapsed_retry' using errcode = '40001';
  end if;

  if v_global.request_count >= p_global_request_limit
     or v_project.request_count >= p_project_request_limit then
    return false;
  end if;

  update private.site_public_asset_budget_windows
     set request_count = request_count + 1, updated_at = v_now
   where window_started_at = v_window and scope_kind = 'global' and scope_key = '*';

  update private.site_public_asset_budget_windows
     set request_count = request_count + 1, updated_at = v_now
   where window_started_at = v_window and scope_kind = 'project' and scope_key = p_project_id::text;

  return true;
end;
$function$;

create or replace function public.reserve_site_public_asset_bytes(
  p_project_id uuid,
  p_bytes bigint,
  p_project_byte_limit bigint,
  p_global_byte_limit bigint
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_window timestamptz;
  v_global private.site_public_asset_budget_windows%rowtype;
  v_project private.site_public_asset_budget_windows%rowtype;
begin
  if p_project_id is null
     or p_bytes is null or p_project_byte_limit is null or p_global_byte_limit is null
     or p_bytes < 1 or p_bytes > 5242880
     or p_project_byte_limit < 1 or p_project_byte_limit > 1099511627776
     or p_global_byte_limit < 1 or p_global_byte_limit > 1099511627776 then
    raise exception 'invalid_site_public_asset_byte_parameters' using errcode = '22023';
  end if;

  v_window := pg_catalog.date_bin(interval '60 seconds', v_now, timestamptz 'epoch');

  insert into private.site_public_asset_budget_windows
    (window_started_at, scope_kind, scope_key)
  values (v_window, 'global', '*')
  on conflict do nothing;

  insert into private.site_public_asset_budget_windows
    (window_started_at, scope_kind, scope_key)
  values (v_window, 'project', p_project_id::text)
  on conflict do nothing;

  -- Same global-then-project lock order as the request reservation function.
  select * into v_global
    from private.site_public_asset_budget_windows
   where window_started_at = v_window
     and scope_kind = 'global'
     and scope_key = '*'
   for update;

  select * into v_project
    from private.site_public_asset_budget_windows
   where window_started_at = v_window
     and scope_kind = 'project'
     and scope_key = p_project_id::text
   for update;

  if pg_catalog.date_bin(interval '60 seconds', pg_catalog.clock_timestamp(), timestamptz 'epoch') <> v_window then
    raise exception 'site_public_asset_budget_window_elapsed_retry' using errcode = '40001';
  end if;

  if v_global.bytes_reserved + p_bytes > p_global_byte_limit
     or v_project.bytes_reserved + p_bytes > p_project_byte_limit then
    return false;
  end if;

  update private.site_public_asset_budget_windows
     set bytes_reserved = bytes_reserved + p_bytes, updated_at = v_now
   where window_started_at = v_window and scope_kind = 'global' and scope_key = '*';

  update private.site_public_asset_budget_windows
     set bytes_reserved = bytes_reserved + p_bytes, updated_at = v_now
   where window_started_at = v_window and scope_kind = 'project' and scope_key = p_project_id::text;

  return true;
end;
$function$;

create or replace function public.prune_site_public_asset_budget_windows(
  p_batch_size integer default 5000
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_deleted integer;
begin
  if p_batch_size is null or p_batch_size < 1 or p_batch_size > 20000 then
    raise exception 'invalid_site_public_asset_prune_batch' using errcode = '22023';
  end if;

  delete from private.site_public_asset_budget_windows
   where ctid in (
     select ctid
       from private.site_public_asset_budget_windows
      where window_started_at < pg_catalog.clock_timestamp() - interval '48 hours'
      order by window_started_at
      limit p_batch_size
   );

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$function$;

revoke all on function public.reserve_site_public_asset_request_budget(uuid, integer, integer) from public, anon, authenticated, service_role;
revoke all on function public.reserve_site_public_asset_bytes(uuid, bigint, bigint, bigint) from public, anon, authenticated, service_role;
revoke all on function public.prune_site_public_asset_budget_windows(integer) from public, anon, authenticated, service_role;

grant execute on function public.reserve_site_public_asset_request_budget(uuid, integer, integer) to service_role;
grant execute on function public.reserve_site_public_asset_bytes(uuid, bigint, bigint, bigint) to service_role;
grant execute on function public.prune_site_public_asset_budget_windows(integer) to service_role;

comment on table private.site_public_asset_budget_windows is
  'Private fixed-window counters for public asset proxy requests and reserved bytes; no IP addresses or customer content.';
comment on function public.reserve_site_public_asset_request_budget(uuid, integer, integer) is
  'Service-role-only atomic reservation against per-project and global 60-second request ceilings; call only after entitlement is confirmed.';
comment on function public.reserve_site_public_asset_bytes(uuid, bigint, bigint, bigint) is
  'Service-role-only atomic reservation of configured per-object bytes against per-project and global 60-second ceilings.';
comment on function public.prune_site_public_asset_budget_windows(integer) is
  'Service-role-only bounded cleanup of budget windows older than 48 hours; do not schedule without a reviewed retention plan.';

commit;
