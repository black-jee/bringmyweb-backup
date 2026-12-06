-- REVIEW ONLY: Testing001 R2 upload session boundary. Install only after PG17 replay.
-- Narrow SECURITY DEFINER is necessary to access and lock the auth.sessions row.
-- Caller must have verified the actual bearer token with Auth, never trust request JSON.
begin;
create function public.reserve_site_r2_session_upload(
 p_owner_user_id uuid,p_session_id uuid,p_project_id uuid,p_asset_id text,p_bytes bigint
) returns boolean language plpgsql security definer set search_path=''
as $session_upload$
begin
 if p_owner_user_id is null or p_session_id is null or p_project_id is null
   or p_asset_id is null or p_asset_id !~ '^ast_r2_[A-Za-z0-9_-]{8,58}$'
   or p_bytes is null or p_bytes not between 1 and 3145728 then return false; end if;
 -- Same owner mutex as the existing reservation/deletion protocol.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner_user_id::text,0));
 perform 1 from auth.sessions s
 where s.id=p_session_id and s.user_id=p_owner_user_id
 and (s.not_after is null or s.not_after>pg_catalog.clock_timestamp())
 for share;
 if not found then return false; end if;
 return public.reserve_site_r2_upload(p_owner_user_id,p_project_id,p_asset_id,p_bytes);
end
$session_upload$;
revoke all on function public.reserve_site_r2_session_upload(uuid,uuid,uuid,text,bigint) from public,anon,authenticated;
grant execute on function public.reserve_site_r2_session_upload(uuid,uuid,uuid,text,bigint) to service_role;
commit;
