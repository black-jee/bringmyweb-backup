-- Testing001 candidate. Apply with the corresponding Edge and frontend changes.
begin;
alter table private.site_test_payment_orders add column replaced_by uuid
  references private.site_test_payment_orders(id) on delete set null;
alter table private.site_customer_support_tickets add column test_refund_payment_id text unique;

create function public.replace_my_test_checkout(p_project_id uuid, p_old_order_id uuid,
  p_plan_id text, p_client_request_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  old_order private.site_test_payment_orders%rowtype;
  replacement record;
begin
  if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then
    raise exception 'account_unavailable';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:' || p_project_id::text,0));
  select * into old_order from private.site_test_payment_orders
    where id=p_old_order_id and project_id=p_project_id and owner_user_id=auth.uid() for update;
  if not found or old_order.plan_id=p_plan_id then raise exception 'replacement_unavailable'; end if;
  if old_order.replaced_by is not null then
    if exists(select 1 from private.site_test_payment_orders where id=old_order.replaced_by
       and client_request_id=p_client_request_id and plan_id=p_plan_id) then return old_order.replaced_by; end if;
    raise exception 'replacement_already_selected';
  end if;
  if old_order.status <> 'created' or old_order.provider_order_id is null
     or old_order.provider_payment_id is not null or old_order.paid_at is not null
     or exists(select 1 from private.site_test_payment_webhook_events where order_id=p_old_order_id)
     or exists(select 1 from private.site_test_payment_orders where project_id=p_project_id
        and owner_user_id=auth.uid() and client_request_id=p_client_request_id) then
    raise exception 'reconcile_existing_order';
  end if;
  update private.site_test_payment_orders set status='failed',updated_at=now() where id=p_old_order_id;
  select * into strict replacement from public.create_site_test_payment_order(p_project_id,p_plan_id,p_client_request_id);
  if replacement.order_status <> 'pending' then raise exception 'replacement_unavailable'; end if;
  update private.site_test_payment_orders set replaced_by=replacement.order_id where id=p_old_order_id;
  return replacement.order_id;
end;
$$;
revoke all on function public.replace_my_test_checkout(uuid,uuid,text,uuid) from public,anon;
grant execute on function public.replace_my_test_checkout(uuid,uuid,text,uuid) to authenticated;

-- Called after the provider evidence transaction commits. A null result means
-- that the normal entitlement finalizer should handle this payment.
create function public.review_replaced_test_capture(p_event_id text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  captured record;
  ticket uuid;
begin
  select o.id,o.owner_user_id,o.project_id,o.amount_minor,o.replaced_by,e.provider_payment_id
    into captured from private.site_test_payment_webhook_events e
    join private.site_test_payment_orders o on o.id=e.order_id
    where e.provider_event_id=p_event_id and o.replaced_by is not null;
  if not found then return null; end if;
  insert into private.site_customer_support_tickets(owner_user_id,project_id,category,subject,message,test_refund_payment_id)
    values(captured.owner_user_id,captured.project_id,'billing_question','Refund review for replaced checkout',
      format('A payment of ₹%s was captured on the replaced order %s. Review the payment for a manual refund. Replacement order: %s.',
        captured.amount_minor/100.0,captured.id,captured.replaced_by),captured.provider_payment_id)
    on conflict(test_refund_payment_id) do nothing returning id into ticket;
  if ticket is null then
    select id into strict ticket from private.site_customer_support_tickets
       where test_refund_payment_id=captured.provider_payment_id and owner_user_id=captured.owner_user_id;
  end if;
  update private.site_test_payment_webhook_events set processing_status='processed',
    processed_at=coalesce(processed_at,now()) where provider_event_id=p_event_id;
  return ticket;
end;
$$;
revoke all on function public.review_replaced_test_capture(text) from public,anon,authenticated;
grant execute on function public.review_replaced_test_capture(text) to service_role;
create function public.get_my_test_refund_reviews(p_order_ids uuid[])
returns table(order_id uuid, ticket_id uuid, ticket_status text, captured_at timestamptz, payment_reference text)
language sql stable security definer set search_path = '' as $$
  select distinct on (o.id)
    o.id, t.id, t.status, e.event_created_at,
    left(e.provider_payment_id, 6) || '…' || right(e.provider_payment_id, 4)
  from private.site_test_payment_orders o
  join private.site_test_payment_webhook_events e on e.order_id = o.id
  join private.site_customer_support_tickets t
    on t.test_refund_payment_id = e.provider_payment_id
   and t.owner_user_id = o.owner_user_id
  where o.owner_user_id = auth.uid() and o.replaced_by is not null
    and o.id = any(p_order_ids) and cardinality(p_order_ids) <= 50
  order by o.id, e.event_created_at, e.provider_event_id
$$;
revoke all on function public.get_my_test_refund_reviews(uuid[]) from public, anon;
grant execute on function public.get_my_test_refund_reviews(uuid[]) to authenticated;
commit;
