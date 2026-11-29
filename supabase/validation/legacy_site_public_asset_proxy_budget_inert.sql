begin;

-- Testing001 migration: atomic request/byte budgets for the integrated public asset proxy.
-- Shared fixed-window request and byte budgets for the Site Studio public asset proxy.
-- IP identity is intentionally absent until the hosted ingress trust contract is verified.
--
-- RELEASE GATE: this SQL must not be applied or enabled on its own. The current
-- site-public-asset Edge handler does not call either reservation RPC. Applying this
-- proposal or enabling public entitlement before the handler is integrated and its
-- fail-closed paths are tested would leave proxy downloads unmetered. Keep this file
-- inert until the Edge integration, runtime validation, thresholds, and operations
-- review are complete.

-- Design note: the single global row is a deliberate serialization point. It provides
-- a strict global ceiling with simple transactional semantics, but may become a
-- throughput bottleneck. Benchmark on disposable infrastructure before approval.
-- These are fixed windows, not rolling windows; boundary bursts can approach twice
-- the configured per-window limit across adjacent windows. Thresholds must account
-- for that, or this design must be replaced with a tested sliding-window algorithm.
--
-- Important ordering constraint: do not reserve a request against the global budget
-- before public entitlement has been confirmed. Otherwise arbitrary, non-existent
-- project UUIDs could consume the global budget and create counter rows. The Edge
-- handler must call site_project_has_public_entitlement first; only an entitled
-- project may reserve its request budget. Reserve before subsequent project,
-- publication, version, and Storage work.

create schema if not exists private;

create table if not exists private.site_public_asset_budget_windows (
  window_started_at timestamptz not null,
  scope_kind text not null check (scope_kind in ('global', 'project')),
  scope_key text not null,
  request_count bigint not null default 0 check (request_count >= 0),
  bytes_reserved bigint not null default 0 check (bytes_reserved >= 0),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (window_started_at, scope_kind, scope_key),
  check (
    (scope_kind = 'global' and scope_key = '*')
    or
    (scope_kind = 'project' and scope_key ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')
  )
);

create index if not exists site_public_asset_budget_windows_retention_idx
  on private.site_public_asset_budget_windows (window_started_at);

alter table private.site_public_asset_budget_windows enable row level security;
revoke all on table private.site_public_asset_budget_windows from public, anon, authenticated, service_role;

create or replace function public.reserve_site_public_asset_request_budget(
  p_project_id uuid,
  p_project_request_limit integer,
  p_global_request_limit integer
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, private
as $function$
declare
  v_now timestamptz := clock_timestamp();
  v_window timestamptz;
  v_global private.site_public_asset_budget_windows%rowtype;
  v_project private.site_public_asset_budget_windows%rowtype;
begin
  if p_project_id is null
     or p_project_request_limit is null or p_global_request_limit is null
     or p_project_request_limit < 1 or p_project_request_limit > 100000
     or p_global_request_limit < 1 or p_global_request_limit > 1000000 then
    raise exception 'invalid_site_public_asset_budget_parameters';
  end if;

  v_window := date_bin(interval '60 seconds', v_now, timestamptz 'epoch');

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

  -- A lock wait can cross a fixed-window boundary. Never reserve against the
  -- stale window selected before waiting; the raised error rolls back both
  -- counter-row inserts and is mapped to a fail-closed 503 by the caller.
  if date_bin(interval '60 seconds', clock_timestamp(), timestamptz 'epoch') <> v_window then
    raise exception 'site_public_asset_budget_window_elapsed_retry';
  end if;

  if v_global.request_count >= p_global_request_limit
     or v_project.request_count >= p_project_request_limit then
    return false;
  end if;

  update private.site_public_asset_budget_windows
     set request_count = request_count + 1, updated_at = v_now
   where window_started_at = v_window
     and scope_kind = 'global'
     and scope_key = '*';

  update private.site_public_asset_budget_windows
     set request_count = request_count + 1, updated_at = v_now
   where window_started_at = v_window
     and scope_kind = 'project'
     and scope_key = p_project_id::text;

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
security definer
set search_path = pg_catalog, private
as $function$
declare
  v_now timestamptz := clock_timestamp();
  v_window timestamptz;
  v_global private.site_public_asset_budget_windows%rowtype;
  v_project private.site_public_asset_budget_windows%rowtype;
begin
  if p_project_id is null
     or p_bytes is null or p_project_byte_limit is null or p_global_byte_limit is null
     or p_bytes < 1 or p_bytes > 3145728
     or p_project_byte_limit < 1 or p_project_byte_limit > 1099511627776
     or p_global_byte_limit < 1 or p_global_byte_limit > 1099511627776 then
    raise exception 'invalid_site_public_asset_byte_parameters';
  end if;

  v_window := date_bin(interval '60 seconds', v_now, timestamptz 'epoch');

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

  -- Apply the same stale-window guard to byte reservations after lock waits.
  if date_bin(interval '60 seconds', clock_timestamp(), timestamptz 'epoch') <> v_window then
    raise exception 'site_public_asset_budget_window_elapsed_retry';
  end if;

  if v_global.bytes_reserved + p_bytes > p_global_byte_limit
     or v_project.bytes_reserved + p_bytes > p_project_byte_limit then
    return false;
  end if;

  update private.site_public_asset_budget_windows
     set bytes_reserved = bytes_reserved + p_bytes, updated_at = v_now
   where window_started_at = v_window
     and scope_kind = 'global'
     and scope_key = '*';

  update private.site_public_asset_budget_windows
     set bytes_reserved = bytes_reserved + p_bytes, updated_at = v_now
   where window_started_at = v_window
     and scope_kind = 'project'
     and scope_key = p_project_id::text;

  return true;
end;
$function$;

create or replace function public.prune_site_public_asset_budget_windows(
  p_batch_size integer default 5000
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, private
as $function$
declare
  v_deleted integer;
begin
  if p_batch_size is null or p_batch_size < 1 or p_batch_size > 20000 then
    raise exception 'invalid_site_public_asset_prune_batch';
  end if;

  delete from private.site_public_asset_budget_windows
   where ctid in (
     select ctid
       from private.site_public_asset_budget_windows
      where window_started_at < clock_timestamp() - interval '48 hours'
      order by window_started_at
      limit p_batch_size
   );

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$function$;

revoke all on function public.reserve_site_public_asset_request_budget(uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.reserve_site_public_asset_bytes(uuid, bigint, bigint, bigint) from public, anon, authenticated;
revoke all on function public.prune_site_public_asset_budget_windows(integer) from public, anon, authenticated;
grant execute on function public.reserve_site_public_asset_request_budget(uuid, integer, integer) to service_role;
grant execute on function public.reserve_site_public_asset_bytes(uuid, bigint, bigint, bigint) to service_role;
grant execute on function public.prune_site_public_asset_budget_windows(integer) to service_role;

comment on table private.site_public_asset_budget_windows is
  'Private shared fixed-window counters for Site Studio public asset proxy requests and reserved bytes; no IP addresses or customer content.';
comment on function public.reserve_site_public_asset_request_budget(uuid, integer, integer) is
  'Service-role-only atomic reservation against per-project and global 60-second request ceilings; call only after entitlement is confirmed.';
comment on function public.reserve_site_public_asset_bytes(uuid, bigint, bigint, bigint) is
  'Service-role-only atomic reservation of the configured full per-object maximum (3 MiB) against per-project and global 60-second byte ceilings.';
comment on function public.prune_site_public_asset_budget_windows(integer) is
  'Service-role-only bounded cleanup of budget windows older than 48 hours; schedule only after separate approval.';

-- Edge integration contract (not implemented in this proposal):
-- 1. Validate method, IDs and required configuration.
-- 2. Call site_project_has_public_entitlement; invalid/ineligible projects return
--    the generic unavailable response without consuming shared budget rows.
-- 3. Only after entitlement succeeds, call request-budget RPC before project,
--    publication, version and Storage metadata/download work.
-- 4. Request RPC false => 429; RPC error/timeout => 503; never continue to Storage.
-- 5. After .info(assetPath) rejects missing/oversized objects, reserve the full
--    MAX_ASSET_BYTES (3 MiB), not assetInfo.size, before .download(). This avoids
--    under-reserving if an object changes between metadata and download. This is safe
--    only after the bucket hard size cap is verified to cover every upload path,
--    including privileged/service-role writers, and legacy oversized objects are
--    excluded. If that invariant cannot be proven, keep delivery disabled.
-- 6. Byte RPC false => 429; RPC error/timeout => 503; never download.
-- 7. Never refund a reservation after an uncertain download; conservative accounting
--    prevents retries from bypassing the egress ceiling.
-- 8. Supply thresholds from reviewed server-side constants, not request parameters.
-- 9. Keep IP/source identity out of this schema until trusted ingress is confirmed.
-- 10. Validate true multi-session concurrency, fixed-window boundary behavior,
--     global lock throughput, failure rollback, and retention on disposable PostgreSQL.

commit;
