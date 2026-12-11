-- CLOSED DRAFT: immutable full-refund evidence for abandoned fixed-price Test Mode orders.
-- No provider mutation, no hold-release grant. A verified refund alone is not
-- sufficient to clear an independently unresolved dispute or competing capture.
begin;
do $guard$ begin
 if to_regclass('private.finance_v2_legacy_checkout_abandonments') is null or private.finance_v2_refund_release_ready() or has_function_privilege('service_role','public.finance_v2_service_abandon_legacy_checkout(uuid,uuid,text,timestamptz,text)','execute') then raise exception 'legacy_refund_evidence_not_closed';end if;
end $guard$;
create table private.finance_v2_legacy_refund_proofs(
 order_id uuid not null references private.finance_v2_legacy_checkout_abandonments(order_id),
 revision integer not null check(revision>0),
 provider_payment_id text not null check(provider_payment_id ~ '^pay_[A-Za-z0-9_-]{1,120}$'),
 evidence_sha256 text not null check(evidence_sha256 ~ '^[a-f0-9]{64}$'),
 event_fingerprint text not null check(event_fingerprint ~ '^[a-f0-9]{32}$'),
 observed_at timestamptz not null,
 recorded_at timestamptz not null default clock_timestamp(),
 primary key(order_id,revision)
);
create table private.finance_v2_legacy_refund_items(
 refund_id text primary key check(refund_id ~ '^rfnd_[A-Za-z0-9_-]{1,120}$'),
 order_id uuid not null references private.finance_v2_legacy_checkout_abandonments(order_id),
 provider_payment_id text not null check(provider_payment_id ~ '^pay_[A-Za-z0-9_-]{1,120}$'),
 amount_minor integer not null check(amount_minor>0),
 provider_created_at timestamptz not null,
 recorded_at timestamptz not null default clock_timestamp()
);
alter table private.finance_v2_legacy_refund_proofs enable row level security;
alter table private.finance_v2_legacy_refund_items enable row level security;
revoke all on private.finance_v2_legacy_refund_proofs,private.finance_v2_legacy_refund_items from public,anon,authenticated,service_role;
create trigger finance_v2_legacy_refund_proof_immutable before update or delete on private.finance_v2_legacy_refund_proofs for each row execute function private.finance_v2_refund_commission_immutable();
create trigger finance_v2_legacy_refund_item_immutable before update or delete on private.finance_v2_legacy_refund_items for each row execute function private.finance_v2_refund_commission_immutable();
create function private.finance_v2_legacy_refund_event_fingerprint(p_order uuid,p_payment text)
returns text language sql stable set search_path='' as $f$
 select md5(jsonb_agg(jsonb_build_array(e.provider_event_id,e.provider_payment_id,e.event_created_at,e.payload_sha256,e.verification_source) order by e.provider_event_id)::text)
 from private.site_test_payment_webhook_events e
 where e.order_id=p_order
 having count(*)>0 and count(*) filter(where e.provider_payment_id is distinct from p_payment)=0
$f$;
revoke all on function private.finance_v2_legacy_refund_event_fingerprint(uuid,text) from public,anon,authenticated,service_role;
create function public.finance_v2_service_record_legacy_full_refund(p_order uuid,p_payment text,p_observed timestamptz,p_hash text,p_items jsonb)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare a private.finance_v2_legacy_checkout_abandonments%rowtype; o private.site_test_payment_orders%rowtype; row_item jsonb; old_item private.finance_v2_legacy_refund_items%rowtype; f text; rid text; minor integer; created timestamptz; total bigint:=0; ids text[]:=array[]::text[]; rev integer;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'legacy_refund_requires_read_committed';end if;
 if p_payment is null or p_payment !~ '^pay_[A-Za-z0-9_-]{1,120}$' or p_observed is null or not isfinite(p_observed) or p_observed>clock_timestamp() or p_observed<clock_timestamp()-interval '90 seconds' or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or jsonb_typeof(p_items) is distinct from 'array' then raise exception 'legacy_refund_proof_invalid';end if;
 if jsonb_array_length(p_items) not between 1 and 20 then raise exception 'legacy_refund_inventory_invalid';end if;
 select * into strict a from private.finance_v2_legacy_checkout_abandonments where order_id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(a.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||a.project_id::text,0));
 select * into strict o from private.site_test_payment_orders where id=a.order_id for update;
 if (o.owner_user_id,o.project_id,o.provider_order_id,o.receipt,o.amount_minor,o.currency,o.status) is distinct from (a.account_id,a.project_id,a.provider_order_id,a.receipt,a.amount_minor,'INR'::text,'failed'::text)
 or o.commercial_terms_id is not null or o.provider_payment_id is not null or o.paid_at is not null or o.finalized_version_id is not null then raise exception 'legacy_refund_order_mismatch';end if;
 f:=private.finance_v2_legacy_refund_event_fingerprint(p_order,p_payment);
 if f is null then raise exception 'legacy_refund_capture_ambiguous';end if;
 for row_item in select value from jsonb_array_elements(p_items) order by value->>'p_refund' loop
  if jsonb_typeof(row_item) is distinct from 'object' or row_item->>'p_payment' is distinct from p_payment or row_item->>'p_provider_order' is distinct from a.provider_order_id or row_item->>'p_currency' is distinct from 'INR' or row_item->>'p_capture_amount' is distinct from a.amount_minor::text then raise exception 'legacy_refund_scope_mismatch';end if;
  rid:=row_item->>'p_refund'; minor:=(row_item->>'p_amount')::integer; created:=(row_item->>'p_created_at')::timestamptz;
  if rid is null or rid !~ '^rfnd_[A-Za-z0-9_-]{1,120}$' or rid=any(ids) or minor is null or minor not between 1 and a.amount_minor or created is null or not isfinite(created) or created>clock_timestamp() or created<a.abandoned_at-interval '5 minutes' then raise exception 'legacy_refund_item_invalid';end if;
  perform pg_advisory_xact_lock(hashtextextended('commercial-verified-refund-id:'||rid,0));
  if exists(select 1 from private.finance_v2_refunds x where x.refund_id=rid) or exists(select 1 from private.commercial_test_verified_refunds x where x.refund_id=rid) or exists(select 1 from private.commercial_test_upgrade_verified_refunds x where x.refund_id=rid) then raise exception 'legacy_refund_identity_collision';end if;
  select * into old_item from private.finance_v2_legacy_refund_items where refund_id=rid;
  if found then
   if (old_item.order_id,old_item.provider_payment_id,old_item.amount_minor,old_item.provider_created_at) is distinct from (p_order,p_payment,minor,created) then raise exception 'legacy_refund_identity_collision';end if;
  else
   insert into private.finance_v2_legacy_refund_items(refund_id,order_id,provider_payment_id,amount_minor,provider_created_at) values(rid,p_order,p_payment,minor,created);
  end if;
  total:=total+minor;ids:=array_append(ids,rid);
 end loop;
 if total<>a.amount_minor or exists(select 1 from private.finance_v2_legacy_refund_items i where i.order_id=p_order and not(i.refund_id=any(ids))) then raise exception 'legacy_refund_inventory_not_full';end if;
 select coalesce(max(revision),0)+1 into rev from private.finance_v2_legacy_refund_proofs where order_id=p_order;
 insert into private.finance_v2_legacy_refund_proofs(order_id,revision,provider_payment_id,evidence_sha256,event_fingerprint,observed_at) values(p_order,rev,p_payment,p_hash,f,p_observed);
 return jsonb_build_object('order_id',p_order,'revision',rev,'refunded_minor',total,'recorded',true,'hold_release_available',false);
end $f$;
revoke all on function public.finance_v2_service_record_legacy_full_refund(uuid,text,timestamptz,text,jsonb) from public,anon,authenticated,service_role;
-- Intentionally retain the late capture hold: actual legacy dispute ingestion,
-- fresh independent provider acceptance and financial retention policy remain
-- prerequisites for a separate, explicitly reviewed owner release operation.
commit;
