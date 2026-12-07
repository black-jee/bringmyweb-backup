-- Disposable PostgreSQL 17 only. Existing synthetic tables from R2 fixtures.
\set ON_ERROR_STOP on
create table public.site_drafts(id uuid primary key,project_id uuid,owner_user_id uuid,document jsonb);
\ir ../r2-stored-orphan-protection.sql
begin;
-- A legacy stored row has no proven receipt time and must not be selected.
set local role service_role;
do $test$
declare p uuid:='99999999-9999-4999-8999-999999999999'; u uuid:='88888888-8888-4888-8888-888888888888'; a text;
begin
 foreach a in array array['ast_r2_orphan_candidate','ast_r2_orphan_draftref','ast_r2_orphan_historyref','ast_r2_orphan_nestedref','ast_r2_orphan_freshone'] loop
  if not public.reserve_site_r2_upload(u,p,a,100) then raise exception 'reserve failed'; end if;
  if public.record_site_r2_put_receipt(p,a) is distinct from 'stored' then raise exception 'receipt failed'; end if;
 end loop;
end;
$test$;
reset role;
update private.site_r2_asset_reservations set created_at=statement_timestamp()-interval '9 days',stored_at=statement_timestamp()-interval '8 days' where asset_id like 'ast_r2_orphan_%' and asset_id<>'ast_r2_orphan_freshone';
insert into public.site_drafts values ('a1111111-1111-4111-8111-111111111111','99999999-9999-4999-8999-999999999999','88888888-8888-4888-8888-888888888888','{"imageAssetId":"ast_r2_orphan_draftref"}');
insert into public.site_versions values ('a2222222-2222-4222-8222-222222222222','99999999-9999-4999-8999-999999999999','88888888-8888-4888-8888-888888888888','{"asset_id":"ast_r2_orphan_historyref"}');
insert into public.site_versions values ('a3333333-3333-4333-8333-333333333333','99999999-9999-4999-8999-999999999999','88888888-8888-4888-8888-888888888888',jsonb_build_object('treeJson','{"items":[{"coverAssetId":"ast_r2_orphan_nest\u0065dref"}]}'));
do $test$
begin
 if private.site_r2_document_refs('{"treeJson":"bad"}') is not null then raise exception 'malformed tree considered safe'; end if;
 if private.site_r2_document_refs('{"a":[{"assetId":"ast_r2_orphan_draftref"},{"assetId":"ast_r2_orphan_draftref"}]}') is distinct from array['ast_r2_orphan_draftref'] then raise exception 'deduplication failed'; end if;
 if private.site_r2_document_refs('{"assetId":"ast_legacy123"}') is distinct from '{}'::text[] then raise exception 'legacy id changed'; end if;
 if private.site_r2_reference_free('99999999-9999-4999-8999-999999999999','ast_r2_orphan_nestedref') then raise exception 'nested reference missed'; end if;
end;
$test$;
set local role service_role;
do $test$
declare a text[]; p uuid:='99999999-9999-4999-8999-999999999999'; c uuid;
begin
 select array_agg(asset_id order by asset_id) into a from public.list_site_r2_stored_orphans();
 if a is distinct from array['ast_r2_orphan_candidate','ast_r2_orphan_draftref','ast_r2_orphan_historyref','ast_r2_orphan_nestedref'] then raise exception 'candidate inventory wrong: %',a; end if;
 if public.claim_site_r2_stored_orphan(p,'ast_r2_orphan_draftref') is not null or public.claim_site_r2_stored_orphan(p,'ast_r2_orphan_historyref') is not null or public.claim_site_r2_stored_orphan(p,'ast_r2_orphan_nestedref') is not null then raise exception 'referenced asset claimed'; end if;
 if public.claim_site_r2_stored_orphan(p,'ast_r2_orphan_freshone') is not null or public.claim_site_r2_stored_orphan(p,'ast_r2_storedone') is not null then raise exception 'fresh or unknown receipt claimed'; end if;
 c:=public.claim_site_r2_stored_orphan(p,'ast_r2_orphan_candidate');
 if c is null or public.claim_site_r2_stored_orphan(p,'ast_r2_orphan_candidate') is distinct from c then raise exception 'durable claim failed'; end if;
 if public.finalize_site_r2_stored_orphan(p,'ast_r2_orphan_candidate',gen_random_uuid()) then raise exception 'wrong claim accepted'; end if;
end;
$test$;
reset role;
do $test$
begin
 begin
  update public.site_drafts set document='{"assetId":"ast_r2_orphan_candidate"}' where id='a1111111-1111-4111-8111-111111111111';
  raise exception 'quarantined ref reintroduced';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.site_versions values ('a4444444-4444-4444-8444-444444444444','99999999-9999-4999-8999-999999999999','88888888-8888-4888-8888-888888888888','{"assetId":"ast_r2_nonexistent"}');
  raise exception 'missing ref accepted';
 exception when insufficient_privilege then null; end;
 begin
  update public.site_drafts set document='{"treeJson":"bad"}' where id='a1111111-1111-4111-8111-111111111111';
  raise exception 'uncertain doc accepted';
 exception when invalid_parameter_value then null; end;
end;
$test$;
update private.site_r2_orphan_jobs set last_attempt_at=statement_timestamp()-interval '6 minutes' where asset_id='ast_r2_orphan_candidate';
set local role service_role;
do $test$
declare a text[]; p uuid:='99999999-9999-4999-8999-999999999999'; c uuid;
begin
 select array_agg(asset_id) into a from public.list_site_r2_stored_orphans();
 if a is distinct from array['ast_r2_orphan_candidate'] then raise exception 'quarantine not retried: %',a; end if;
 c:=public.claim_site_r2_stored_orphan(p,'ast_r2_orphan_candidate');
 if c is null or not public.finalize_site_r2_stored_orphan(p,'ast_r2_orphan_candidate',c) then raise exception 'finalize failed'; end if;
 if public.reserve_site_r2_upload('88888888-8888-4888-8888-888888888888',p,'ast_r2_orphan_candidate',100) then raise exception 'retired key reused'; end if;
end;
$test$;
reset role;
do $test$
begin
 if exists(select 1 from private.site_r2_orphan_jobs where asset_id='ast_r2_orphan_candidate') then raise exception 'orphan job leaked'; end if;
 if (select count(*) from private.site_r2_asset_reservations where asset_id in ('ast_r2_orphan_draftref','ast_r2_orphan_historyref','ast_r2_orphan_nestedref') and state='stored')<>3 then raise exception 'referenced assets changed'; end if;
 if has_function_privilege('anon','public.list_site_r2_stored_orphans()','EXECUTE') or has_function_privilege('authenticated','public.claim_site_r2_stored_orphan(uuid,text)','EXECUTE') or has_function_privilege('authenticated','public.finalize_site_r2_stored_orphan(uuid,text,uuid)','EXECUTE') then raise exception 'client RPC exposed'; end if;
end;
$test$;
rollback;
