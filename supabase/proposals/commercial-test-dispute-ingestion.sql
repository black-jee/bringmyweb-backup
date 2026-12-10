-- TESTING001 proposal only. Must follow private dispute ledger and hold triggers.
-- No provider credentials in SQL. The service caller must independently verify
-- the signed raw body and provider identity before invoking this entry point.
begin;
create table private.commercial_test_dispute_ingestion_release(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.commercial_test_dispute_ingestion_release values(true,false);
alter table private.commercial_test_dispute_ingestion_release enable row level security;
revoke all on private.commercial_test_dispute_ingestion_release from public,anon,authenticated,service_role;
create function public.commercial_test_ingest_verified_dispute(
 p_mode text,p_event text,p_dispute text,p_payment text,p_order text,p_capture integer,
 p_amount integer,p_deducted integer,p_currency text,p_kind text,p_status text,
 p_event_at timestamptz,p_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_mode is distinct from 'test' then raise exception 'dispute_test_mode_required';end if;
 if p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_event is distinct from 'sha256:'||p_hash then
   raise exception 'dispute_signed_digest_required';
 end if;
 perform 1 from private.commercial_test_dispute_ingestion_release where singleton and enabled for share;
 if not found then raise exception 'dispute_ingestion_disabled';end if;
 return private.commercial_test_record_dispute_event(p_mode,p_event,p_dispute,p_payment,p_order,p_capture,p_amount,p_deducted,p_currency,p_kind,p_status,p_event_at,p_hash);
end $$;
revoke all on function public.commercial_test_ingest_verified_dispute(text,text,text,text,text,integer,integer,integer,text,text,text,timestamptz,text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_ingest_verified_dispute(text,text,text,text,text,integer,integer,integer,text,text,text,timestamptz,text) to service_role;
commit;
