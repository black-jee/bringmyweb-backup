create temp table finance_v2_cutover_baseline on commit drop as select id,private.site_project_has_preview_entitlement(id) preview,public.site_project_has_public_entitlement(id) public_allowed from public.site_projects;
create temp table finance_v2_cutover_legacy on commit drop as select count(*) n,md5(coalesce(string_agg(to_jsonb(o)::text,'' order by id),'')) fingerprint from private.site_test_payment_orders o;
-- Finance V2 cutover interlock, installed closed. Existing paid records are retained.
-- Global retirement remains false until historical renewal compatibility and
-- recovery acceptance. The pilot cutover isolates only the assigned account.
alter table private.finance_v2_checkout_release add column legacy_new_orders_retired boolean not null default false;

create function private.finance_v2_guard_legacy_initiation() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; mode text:=tg_argv[0]; r private.commercial_test_upgrade_reservations%rowtype; block_old boolean;
begin
 if mode='order' then
  actor:=new.owner_user_id;
  if tg_op='UPDATE' then
   -- Recovery can attach existing references, reconcile, fail or finalize.
   -- Only an unstarted base-order transition to provider submission is new.
   if old.status is distinct from 'pending' or new.status is distinct from 'requesting' then return new;end if;
  end if;
 elsif mode='reservation' or mode='access' then actor:=new.account_id;
 elsif mode='upgrade_submission' then
  select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
  actor:=r.account_id;
 elsif mode='trial' then actor:=new.owner_user_id;
 else raise exception 'finance_v2_invalid_legacy_guard';end if;
 if actor is null then raise exception 'finance_v2_legacy_identity_required' using errcode='23514';end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'finance_v2_requires_read_committed' using errcode='40001';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 -- Serialize with changing the release flags; the account lock is shared with V2 reservation.
 select legacy_new_orders_retired or (cutover_ready and pilot_account_id=actor) into strict block_old from private.finance_v2_checkout_release where singleton for share;
 if exists(select 1 from private.finance_v2_orders o where o.account_id=actor and o.status in ('reserved','fulfilled')) then
  raise exception 'finance_v2_legacy_initiation_blocked' using errcode='55000';
 end if;
 -- Trial and complimentary access are separately reviewed entitlements.
 -- Do not disable them globally merely because old paid checkout is retired.
 if mode not in ('trial','access') and coalesce(block_old,false) then
  raise exception 'finance_v2_legacy_checkout_retired' using errcode='55000';
 end if;
 return new;
end $$;
revoke all on function private.finance_v2_guard_legacy_initiation() from public,anon,authenticated,service_role;

create trigger aaa_finance_v2_legacy_order_guard before insert or update of status on private.site_test_payment_orders for each row execute function private.finance_v2_guard_legacy_initiation('order');
create trigger aaa_finance_v2_legacy_upgrade_guard before insert on private.site_test_payment_upgrade_orders for each row execute function private.finance_v2_guard_legacy_initiation('order');
create trigger aaa_finance_v2_legacy_publishing_guard before insert or update of status on private.site_publishing_orders for each row execute function private.finance_v2_guard_legacy_initiation('order');
create trigger aaa_finance_v2_legacy_reservation_guard before insert on private.commercial_test_reservations for each row execute function private.finance_v2_guard_legacy_initiation('reservation');
create trigger aaa_finance_v2_legacy_upgrade_reservation_guard before insert on private.commercial_test_upgrade_reservations for each row execute function private.finance_v2_guard_legacy_initiation('reservation');
create trigger aaa_finance_v2_legacy_upgrade_submission_guard before insert on private.commercial_test_upgrade_submission_intents for each row execute function private.finance_v2_guard_legacy_initiation('upgrade_submission');
create trigger aaa_finance_v2_legacy_access_binding_guard before insert on private.commercial_test_access_bindings for each row execute function private.finance_v2_guard_legacy_initiation('access');
create trigger aaa_finance_v2_legacy_access_claim_guard before insert on private.commercial_test_access_claims for each row execute function private.finance_v2_guard_legacy_initiation('access');
create trigger aaa_finance_v2_legacy_trial_guard before insert on private.site_account_trial_claims for each row execute function private.finance_v2_guard_legacy_initiation('trial');

do $$begin
 if exists(select 1 from finance_v2_cutover_baseline b where b.preview is distinct from private.site_project_has_preview_entitlement(b.id) or b.public_allowed is distinct from public.site_project_has_public_entitlement(b.id)) then raise exception 'legacy entitlement changed';end if;
 if exists(select 1 from finance_v2_cutover_legacy b where b.n is distinct from (select count(*) from private.site_test_payment_orders) or b.fingerprint is distinct from (select md5(coalesce(string_agg(to_jsonb(o)::text,'' order by id),'')) from private.site_test_payment_orders o)) then raise exception 'legacy payment records changed';end if;
 if exists(select 1 from private.finance_v2_checkout_release where enabled or provider_ready or fulfillment_ready or cutover_ready or legacy_new_orders_retired or pilot_account_id is not null) then raise exception 'finance_v2_release_not_closed';end if;
end $$;