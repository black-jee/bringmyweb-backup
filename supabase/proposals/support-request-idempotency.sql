-- Proposal only; preserve existing four-argument support endpoint for older clients.
-- New callers supply a stable request UUID for each logical submission.
begin;
alter table private.site_customer_support_tickets add column request_key uuid;
create unique index site_customer_support_request_key_idx
 on private.site_customer_support_tickets(owner_user_id,request_key) where request_key is not null;
create function private.create_my_support_ticket_idempotent(
 p_request_key uuid,p_project_id uuid,p_category text,p_subject text,p_message text
) returns uuid language plpgsql volatile security definer set search_path='' as $$
declare a uuid:=auth.uid(); existing private.site_customer_support_tickets%rowtype; t uuid;
begin
 if a is null then raise exception 'site_authentication_required' using errcode='28000';end if;
 perform private.require_site_customer_support_enabled();
 if not coalesce(private.is_active_account_for_write(),false) then raise exception 'site_account_inactive' using errcode='42501';end if;
 if p_request_key is null then raise exception 'support_request_key_required' using errcode='22023';end if;
 -- Serialize only retries of the same account/key. Unique index is defense in depth.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(a::text||':'||p_request_key::text,0));
 select * into existing from private.site_customer_support_tickets where owner_user_id=a and request_key=p_request_key;
 if found then
  if existing.project_id is distinct from p_project_id
   or existing.category is distinct from btrim(coalesce(p_category,''))
   or existing.subject is distinct from btrim(coalesce(p_subject,''))
   or existing.message is distinct from btrim(coalesce(p_message,'')) then
    raise exception 'support_request_key_conflict' using errcode='22023';
  end if;
  return existing.id;
 end if;
 -- Reuse all existing validation, ownership and atomic rate-limit checks.
 t:=private.create_my_site_customer_support_ticket(p_project_id,p_category,p_subject,p_message);
 update private.site_customer_support_tickets set request_key=p_request_key where id=t and owner_user_id=a;
 if not found then raise exception 'support_request_key_not_saved';end if;
 return t;
end $$;
revoke all on function private.create_my_support_ticket_idempotent(uuid,uuid,text,text,text) from public,anon,authenticated,service_role;
grant execute on function private.create_my_support_ticket_idempotent(uuid,uuid,text,text,text) to authenticated;
create function public.create_my_support_ticket_idempotent(
 p_request_key uuid,p_project_id uuid,p_category text,p_subject text,p_message text
) returns uuid language sql volatile security invoker set search_path='' as $$
 select private.create_my_support_ticket_idempotent(p_request_key,p_project_id,p_category,p_subject,p_message);
$$;
revoke all on function public.create_my_support_ticket_idempotent(uuid,uuid,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.create_my_support_ticket_idempotent(uuid,uuid,text,text,text) to authenticated;
commit;
-- Before installation: rollback tests for replay, distinct payload rejection,
-- different accounts, rate-limit preservation, inactive/disabled/anonymous denial.
-- Browser must retain the same key for uncertain retry, never retry with a fresh key.
-- No changes to existing ticket data, financial controls, or public report endpoints.
