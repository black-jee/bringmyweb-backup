-- Uninstalled Testing001 proposal. Depends on commercial-test-upgrade-reservation.sql.
-- Deliberately no public RPC, provider submission, release toggle or resolution path.
-- Future trusted adapter must establish provider refund/dispute completeness BEFORE
-- inserting an intent, commit the intent BEFORE network I/O, and resolve it only
-- through an independently verified settlement/reconciliation transaction.
-- Until that resolver exists this is a permanent fail-closed quarantine.
create table private.commercial_test_upgrade_submission_intents(
 reservation_id uuid primary key references private.commercial_test_upgrade_reservations(id),
 recorded_at timestamptz not null default clock_timestamp()
);
alter table private.commercial_test_upgrade_submission_intents enable row level security;
revoke all on private.commercial_test_upgrade_submission_intents from public,anon,authenticated,service_role;
create trigger commercial_upgrade_submission_immutable before update or delete
 on private.commercial_test_upgrade_submission_intents for each row
 execute function private.commercial_test_immutable_evidence();

create function private.commercial_test_guard_upgrade_submission() returns trigger
language plpgsql security definer set search_path='' as $$
declare r private.commercial_test_upgrade_reservations%rowtype;
begin
 if current_setting('transaction_isolation')<>'read committed' then
   raise exception 'commercial_requires_read_committed' using errcode='40001';
 end if;
 select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 if not exists(select 1 from public.site_projects p where p.id=r.project_id and p.owner_user_id=r.account_id)
 or r.expires_at<=clock_timestamp()
 or exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=r.id)
 or exists(select 1 from private.commercial_test_upgrade_submission_intents i join private.commercial_test_upgrade_reservations u on u.id=i.reservation_id where u.account_id=r.account_id)
 then raise exception 'commercial_upgrade_submission_not_eligible' using errcode='55000'; end if;
 new.recorded_at:=clock_timestamp();
 return new;
end $$;
revoke all on function private.commercial_test_guard_upgrade_submission() from public,anon,authenticated,service_role;
create trigger commercial_upgrade_submission_guard before insert
 on private.commercial_test_upgrade_submission_intents for each row execute function private.commercial_test_guard_upgrade_submission();

create function private.commercial_test_guard_upgrade_submission_cancel() returns trigger
language plpgsql security definer set search_path='' as $$
declare owner_id uuid;
begin
 if current_setting('transaction_isolation')<>'read committed' then
   raise exception 'commercial_requires_read_committed' using errcode='40001';
 end if;
 select account_id into strict owner_id from private.commercial_test_upgrade_reservations where id=new.reservation_id;
 perform pg_advisory_xact_lock(hashtextextended(owner_id::text,0));
 if exists(select 1 from private.commercial_test_upgrade_submission_intents where reservation_id=new.reservation_id)
 then raise exception 'commercial_upgrade_submission_requires_resolution' using errcode='55000'; end if;
 return new;
end $$;
revoke all on function private.commercial_test_guard_upgrade_submission_cancel() from public,anon,authenticated,service_role;
create trigger commercial_upgrade_submission_cancel_guard before insert
 on private.commercial_test_upgrade_reservation_cancels for each row execute function private.commercial_test_guard_upgrade_submission_cancel();

create or replace function private.commercial_test_assert_new_intent(
 p_owner uuid,p_project uuid,p_reservation uuid default null
) returns void language plpgsql security definer set search_path='' as $$
declare v_bound_here boolean; v_has_history boolean;
begin
 if p_owner is null or p_project is null then raise exception 'commercial_intent_identity_required' using errcode='23514'; end if;
 if current_setting('transaction_isolation')<>'read committed' then
   raise exception 'commercial_intent_requires_read_committed' using errcode='40001';
 end if;
 -- Existing writers already take the same owner lock before the project lock.
 -- The trigger is an additional backstop for every insert path.
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 if not exists(select 1 from public.site_projects p where p.id=p_project and p.owner_user_id=p_owner) then
   raise exception 'commercial_intent_project_not_owned' using errcode='42501';
 end if;

 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=p_owner and b.project_id<>p_project) then
   raise exception 'access_account_already_bound' using errcode='55000';
 end if;

 if exists(select 1 from private.commercial_test_upgrade_submission_intents i join private.commercial_test_upgrade_reservations r on r.id=i.reservation_id where r.account_id=p_owner) then
   raise exception 'commercial_upgrade_submission_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.commercial_test_upgrade_reservations u where u.account_id=p_owner and u.expires_at>clock_timestamp() and not exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=u.id)) then
   raise exception 'commercial_existing_upgrade_reservation_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status in ('reserved','provider_unknown','created'))
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created')) then
   raise exception 'commercial_existing_order_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.commercial_test_reservations r where r.account_id=p_owner
    and r.status='reserved' and r.expires_at>clock_timestamp()
    and r.id is distinct from p_reservation) then
   raise exception 'commercial_existing_reservation_requires_resolution' using errcode='55000';
 end if;
 if p_reservation is not null and not exists(
   select 1 from private.commercial_test_reservations r join private.commercial_test_quotes q on q.id=r.quote_id
   where r.id=p_reservation and r.account_id=p_owner and q.account_id=p_owner and q.project_id=p_project
    and r.status='reserved' and r.expires_at>clock_timestamp()) then
   raise exception 'commercial_reservation_not_convertible' using errcode='55000';
 end if;

 -- Never bind a new site when this account has paid/trial/publication history elsewhere.
 -- Grandfather existing bound sites: no deletion, cancellation or forced migration of historic sites.
 select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner and c.claimed_project_id=p_project)
 or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner and b.project_id=p_project)
 or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner and pub.project_id=p_project)
 or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 into v_bound_here;
 if not v_bound_here then
   select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner)
   or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner)
   or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner)
   or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_owner)
   into v_has_history;
   if v_has_history then raise exception 'commercial_account_already_bound_to_site' using errcode='55000'; end if;
 end if;
end $$;
revoke all on function private.commercial_test_assert_new_intent(uuid,uuid,uuid) from public,anon,authenticated,service_role;

-- A submitted reservation must remain discoverable even after review expiry.
-- Submission quarantine is not a payment or an entitlement; no cancellation
-- or new financial intent is authorized by this recovery representation.
create or replace function private.commercial_test_upgrade_reservation_result(r private.commercial_test_upgrade_reservations)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('reservation_id',r.id,'project_id',r.project_id,'request_id',r.request_id,'target_days',r.target_days,'target_revision',r.target_revision,'target_amount_minor',r.target_amount_minor,'unused_credit_minor',r.credit_minor,'amount_due_minor',r.amount_due_minor,'currency','INR','expires_at',r.expires_at,
 'status',case when exists(select 1 from private.commercial_test_upgrade_submission_intents i where i.reservation_id=r.id) then 'submission_pending'
 when exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=r.id) then 'cancelled'
 when r.expires_at<=statement_timestamp() then 'expired' else 'reserved' end,
 'reconciliation_required',exists(select 1 from private.commercial_test_upgrade_submission_intents i where i.reservation_id=r.id),
 'payment_enabled',false,'review_only',true,'requires_verified_refund_check',true)
$$;
revoke all on function private.commercial_test_upgrade_reservation_result(private.commercial_test_upgrade_reservations) from public,anon,authenticated,service_role;

create or replace function public.commercial_test_my_upgrade_review_reservation()
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();r private.commercial_test_upgrade_reservations%rowtype;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 select * into r from private.commercial_test_upgrade_reservations x where x.account_id=actor
 and (exists(select 1 from private.commercial_test_upgrade_submission_intents i where i.reservation_id=x.id)
 or (x.expires_at>clock_timestamp() and not exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=x.id)))
 order by exists(select 1 from private.commercial_test_upgrade_submission_intents i where i.reservation_id=x.id) desc,x.created_at desc limit 1;
 if not found then return null;end if;
 return private.commercial_test_upgrade_reservation_result(r);
end $$;
revoke all on function public.commercial_test_my_upgrade_review_reservation() from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_my_upgrade_review_reservation() to authenticated;
