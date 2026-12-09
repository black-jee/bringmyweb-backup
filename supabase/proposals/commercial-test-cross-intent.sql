-- Testing001 only. Apply after commercial order terms, fulfillment and offer lifecycle.
-- Guard new financial intents, not historical records or normal recovery transitions.
-- Never install in Production. No historical rows are changed by this proposal.

create function private.commercial_test_assert_new_intent(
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

create function private.commercial_test_guard_new_order()
returns trigger language plpgsql security definer set search_path='' as $$
declare open_new boolean; open_old boolean; r_id uuid; t private.commercial_test_order_terms%rowtype;
begin
 open_new:=case tg_argv[0] when 'upgrade' then new.status in ('reserved','provider_unknown','created')
   else new.status in ('pending','requesting','provider_unknown','created') end;
 if tg_op='UPDATE' then
   open_old:=case tg_argv[0] when 'upgrade' then old.status in ('reserved','provider_unknown','created')
     else old.status in ('pending','requesting','provider_unknown','created') end;
   if open_old and open_new then
     if new.owner_user_id is distinct from old.owner_user_id or new.project_id is distinct from old.project_id then
       raise exception 'commercial_open_intent_identity_immutable' using errcode='23514';
     end if;
     return new; -- provider attachment, reconciliation, and ordinary retries remain allowed.
   end if;
   if open_new and not open_old then
     raise exception 'commercial_terminal_intent_cannot_reopen' using errcode='55000';
   end if;
   return new;
 end if;
 if not open_new then return new; end if;
 if tg_argv[0]='test' then
   -- Only the exact frozen commercial order may convert its own reservation.
   if new.commercial_terms_id is not null then
     select * into strict t from private.commercial_test_order_terms ct where ct.order_id=new.commercial_terms_id;
     if t.order_id is distinct from new.id or t.account_id is distinct from new.owner_user_id
       or t.project_id is distinct from new.project_id or t.request_id is distinct from new.client_request_id then
       raise exception 'commercial_intent_terms_mismatch' using errcode='23514';
     end if;
     r_id:=t.reservation_id;
   end if;
 end if;
 perform private.commercial_test_assert_new_intent(new.owner_user_id,new.project_id,r_id);
 return new;
end $$;
create trigger commercial_test_guard_new_order before insert or update of status,owner_user_id,project_id
 on private.site_test_payment_orders for each row execute function private.commercial_test_guard_new_order('test');
create trigger commercial_test_guard_new_order before insert or update of status,owner_user_id,project_id
 on private.site_test_payment_upgrade_orders for each row execute function private.commercial_test_guard_new_order('upgrade');
create trigger commercial_test_guard_new_order before insert or update of status,owner_user_id,project_id
 on private.site_publishing_orders for each row execute function private.commercial_test_guard_new_order('publishing');
revoke all on function private.commercial_test_guard_new_order() from public,anon,authenticated,service_role;

create function private.commercial_test_guard_new_reservation()
returns trigger language plpgsql security definer set search_path='' as $$
declare project uuid;
begin
 if tg_op='UPDATE' then
   if new.account_id is distinct from old.account_id or new.quote_id is distinct from old.quote_id
      or new.request_id is distinct from old.request_id then
     raise exception 'commercial_reservation_identity_immutable' using errcode='23514';
   end if;
   if new.status='reserved' and old.status<>'reserved' then raise exception 'commercial_terminal_reservation_cannot_reopen'; end if;
   return new;
 end if;
 if new.status<>'reserved' then return new; end if;
 select q.project_id into strict project from private.commercial_test_quotes q where q.id=new.quote_id and q.account_id=new.account_id;
 perform private.commercial_test_assert_new_intent(new.account_id,project,null);
 return new;
end $$;
create trigger commercial_test_guard_new_reservation before insert or update of status,account_id,quote_id,request_id
 on private.commercial_test_reservations for each row execute function private.commercial_test_guard_new_reservation();
revoke all on function private.commercial_test_guard_new_reservation() from public,anon,authenticated,service_role;

create function private.commercial_test_guard_new_trial()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 -- Existing trial claim retries use the installed lookup path, not a new INSERT.
 perform private.commercial_test_assert_new_intent(new.owner_user_id,new.claimed_project_id,null);
 return new;
end $$;
create trigger commercial_test_guard_new_trial before insert on private.site_account_trial_claims
 for each row execute function private.commercial_test_guard_new_trial();
revoke all on function private.commercial_test_guard_new_trial() from public,anon,authenticated,service_role;
