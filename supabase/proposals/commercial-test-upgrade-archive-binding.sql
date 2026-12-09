-- Uninstalled candidate, after activation and review bridge proposals.
-- No new grants or release changes; clearance recording remains independent.
create function private.commercial_test_require_archived_upgrade_review(p_reservation uuid,p_clearance uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(
  select 1 from private.commercial_test_upgrade_clearances c
  join private.commercial_test_upgrade_review_archives a on a.clearance_id=c.id
  join private.commercial_test_upgrade_review_jobs j on j.id=a.job_id
  where c.id=p_clearance and c.reservation_id=p_reservation and j.reservation_id=p_reservation
   and a.reviewed_at=c.verified_at and a.facts=c.facts and a.evidence_digest=c.evidence_digest
   and a.reviewed_at>=j.created_at and a.recorded_at>=a.reviewed_at and a.recorded_at<=j.expires_at
 ) then raise exception 'commercial_upgrade_archived_review_required';end if;
end $$;
revoke all on function private.commercial_test_require_archived_upgrade_review(uuid,uuid) from public,anon,authenticated,service_role;

create or replace function private.commercial_test_guard_upgrade_activation()
returns trigger language plpgsql security definer set search_path='' as $$
declare r private.commercial_test_upgrade_reservations%rowtype;
begin
 select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 perform 1 from private.commercial_test_upgrade_activation_release where singleton and enabled for share;
 if not found then raise exception 'commercial_upgrade_activation_disabled';end if;
 if not exists(select 1 from auth.users u where u.id=r.account_id and (u.banned_until is null or u.banned_until<=clock_timestamp())
 and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id))
 then raise exception 'account_unavailable' using errcode='42501';end if;
 perform private.commercial_test_validate_upgrade_capture(r.id);
 perform private.commercial_test_require_upgrade_clearance(r.id,new.clearance_id);
 perform private.commercial_test_require_archived_upgrade_review(r.id,new.clearance_id);
 perform private.commercial_test_assert_upgrade_ledger_complete(r.id);
 new.activated_at:=clock_timestamp();
 return new;
end $$;
revoke all on function private.commercial_test_guard_upgrade_activation() from public,anon,authenticated,service_role;
