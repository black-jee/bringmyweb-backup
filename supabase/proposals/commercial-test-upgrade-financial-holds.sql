-- Review-only Test Mode candidate. Install after dispute evidence and both refund ledgers,
-- upgrade reservation, submission and activation modules. No grants or entitlement edits.
begin;
create function private.commercial_test_assert_upgrade_financial_hold_clear(
 p_account uuid,p_project uuid,p_source uuid,p_review jsonb,p_reservation uuid)
returns void language plpgsql security definer set search_path='' as $$
declare source_id uuid; segment jsonb;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 if p_account is null or p_project is null or p_source is null or p_review is null
 or jsonb_typeof(p_review->'credit_segments') is distinct from 'array'
 then raise exception 'commercial_upgrade_credit_identity_invalid';end if;
 if jsonb_array_length(p_review->'credit_segments')=0 then raise exception 'commercial_upgrade_credit_identity_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_account::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||p_project::text,0));
 -- Validate every funding segment, not only the most recent order.
 for source_id in select p_source union select (x->>'order_id')::uuid from jsonb_array_elements(p_review->'credit_segments') x
 loop
  if source_id is null or not exists(
   select 1 from private.site_test_payment_orders o
   join private.commercial_test_order_terms t on t.order_id=o.id
   join private.commercial_test_settlements s on s.order_id=o.id
   where o.id=source_id and o.owner_user_id=p_account and o.project_id=p_project
   and o.commercial_terms_id=o.id and o.status='paid' and o.verification_status='verified'
   and t.payment_mode='test' and t.amount_minor=o.amount_minor and t.currency=o.currency
   and s.provider_payment_id=o.provider_payment_id and s.provider_order_id=o.provider_order_id and s.paid_at=o.paid_at)
  then raise exception 'commercial_upgrade_credit_identity_invalid';end if;
  if exists(select 1 from private.commercial_test_verified_refunds f where f.order_id=source_id)
  or exists(select 1 from private.commercial_test_dispute_events e where e.lane='ordinary' and e.purchase_id=source_id)
  then raise exception 'commercial_upgrade_source_financial_review_required';end if;
 end loop;
 if p_reservation is not null and (
 exists(select 1 from private.commercial_test_upgrade_verified_refunds f where f.reservation_id=p_reservation)
 or exists(select 1 from private.commercial_test_dispute_events e where e.lane='upgrade' and e.purchase_id=p_reservation))
 then raise exception 'commercial_upgrade_capture_financial_review_required';end if;
end $$;
revoke all on function private.commercial_test_assert_upgrade_financial_hold_clear(uuid,uuid,uuid,jsonb,uuid) from public,anon,authenticated,service_role;

create function private.commercial_test_guard_upgrade_financial_hold()
returns trigger language plpgsql security definer set search_path='' as $$
declare r private.commercial_test_upgrade_reservations%rowtype;
begin
 if tg_table_name='commercial_test_upgrade_reservations' then
  perform private.commercial_test_assert_upgrade_financial_hold_clear(new.account_id,new.project_id,new.source_order_id,new.review,null);
 else
  select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
  perform private.commercial_test_assert_upgrade_financial_hold_clear(r.account_id,r.project_id,r.source_order_id,r.review,r.id);
 end if;
 return new;
end $$;
revoke all on function private.commercial_test_guard_upgrade_financial_hold() from public,anon,authenticated,service_role;
create trigger commercial_upgrade_financial_hold_reservation before insert on private.commercial_test_upgrade_reservations
 for each row execute function private.commercial_test_guard_upgrade_financial_hold();
create trigger commercial_upgrade_financial_hold_submission before insert on private.commercial_test_upgrade_submission_intents
 for each row execute function private.commercial_test_guard_upgrade_financial_hold();
create trigger commercial_upgrade_financial_hold_activation before insert on private.commercial_test_upgrade_activations
 for each row execute function private.commercial_test_guard_upgrade_financial_hold();
commit;
