-- Disposable PG17 only, after active-account-recovery-fixture.sql.
\set ON_ERROR_STOP on
\ir ../r2-active-account-recovery-retry.sql
begin;
-- Other synthetic reservations should not affect the bounded fixture.
insert into private.site_r2_abandoned_retry(project_id,asset_id,last_attempt_at)
select project_id,asset_id,statement_timestamp() from private.site_r2_asset_reservations;
set local role service_role;
do $test$
declare p uuid:='99999999-9999-4999-8999-999999999999'; u uuid:='88888888-8888-4888-8888-888888888888';
begin
 for i in 1..12 loop
  if not public.reserve_site_r2_upload(u,p,'ast_r2_retryfixture'||lpad(i::text,2,'0'),100) then raise exception 'fixture reservation failed'; end if;
 end loop;
end;
$test$;
reset role;
update private.site_r2_asset_reservations set created_at=statement_timestamp()-interval '26 hours'
 where asset_id like 'ast_r2_retryfixture%';
set local role service_role;
do $test$
declare a text[]; b text[]; c uuid; p uuid:='99999999-9999-4999-8999-999999999999';
begin
 select array_agg(asset_id order by asset_id) into a from public.list_site_r2_abandoned_reservations();
 if cardinality(a) is distinct from 8 or a[1]<>'ast_r2_retryfixture01' or a[8]<>'ast_r2_retryfixture08' then raise exception 'first batch wrong: %',a; end if;
 -- All eight simulate a failed run; one has already acquired a durable fence.
 c:=public.claim_site_r2_abandoned_reservation(p,'ast_r2_retryfixture01');
 if c is null then raise exception 'fence claim failed'; end if;
 select array_agg(asset_id order by asset_id) into b from public.list_site_r2_abandoned_reservations();
 if cardinality(b) is distinct from 4 or b[1]<>'ast_r2_retryfixture09' or b[4]<>'ast_r2_retryfixture12' or a&&b then raise exception 'later batch starved: %',b; end if;
 if exists(select 1 from public.list_site_r2_abandoned_reservations()) then raise exception 'cooldown bypassed'; end if;
end;
$test$;
reset role;
update private.site_r2_abandoned_retry set last_attempt_at=statement_timestamp()-interval '6 minutes'
 where asset_id in ('ast_r2_retryfixture01','ast_r2_retryfixture09');
set local role service_role;
do $test$
declare a text[]; c uuid; p uuid:='99999999-9999-4999-8999-999999999999';
begin
 select array_agg(asset_id order by asset_id) into a from public.list_site_r2_abandoned_reservations();
 if a is distinct from array['ast_r2_retryfixture01','ast_r2_retryfixture09'] then raise exception 'retry selection wrong: %',a; end if;
 c:=public.claim_site_r2_abandoned_reservation(p,'ast_r2_retryfixture01');
 if c is null then raise exception 'fenced retry failed'; end if;
 if not public.finalize_site_r2_abandoned_reservation(p,'ast_r2_retryfixture01',c) then raise exception 'retry finalization failed'; end if;
 if exists(select 1 from private.site_r2_abandoned_retry where project_id=p and asset_id='ast_r2_retryfixture01') then raise exception 'retry row did not cascade'; end if;
 if exists(select 1 from public.list_site_r2_abandoned_reservations()) then raise exception 'retry cooldown bypassed'; end if;
end;
$test$;
reset role;
do $test$
begin
 if has_table_privilege('anon','private.site_r2_abandoned_retry','SELECT,INSERT,UPDATE,DELETE')
 or has_table_privilege('authenticated','private.site_r2_abandoned_retry','SELECT,INSERT,UPDATE,DELETE')
 or has_function_privilege('anon','public.list_site_r2_abandoned_reservations()','EXECUTE')
 or has_function_privilege('authenticated','public.list_site_r2_abandoned_reservations()','EXECUTE') then raise exception 'retry access widened'; end if;
end;
$test$;
rollback;
