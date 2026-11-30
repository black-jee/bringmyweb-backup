create or replace function public.process_razorpay_webhook_event(p_event_id text)
returns table (
  processing_status text,
  billing_status text,
  processing_note text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event private.razorpay_webhook_events%rowtype;
  v_account public.site_billing_accounts%rowtype;
  v_priority smallint;
  v_next_status text;
  v_provider_status text;
  v_grace_ends_at timestamptz;
  v_last_payment_at timestamptz;
  v_cancelled_at timestamptz;
  v_completed_at timestamptz;
begin
  if p_event_id is null or char_length(btrim(p_event_id)) not between 1 and 128 then
    raise exception 'invalid_razorpay_webhook_event_id'
      using errcode = '22023';
  end if;

  select e.* into v_event
  from private.razorpay_webhook_events e
  where e.provider_event_id = btrim(p_event_id)
  for update;

  if not found then
    raise exception 'razorpay_webhook_event_not_found'
      using errcode = 'P0002';
  end if;

  if v_event.processing_status <> 'received' then
    select b.billing_status into v_next_status
    from public.site_billing_accounts b
    where b.razorpay_subscription_id = v_event.razorpay_subscription_id;
    return query select v_event.processing_status, v_next_status, v_event.processing_note;
    return;
  end if;

  select b.* into v_account
  from public.site_billing_accounts b
  where b.razorpay_subscription_id = v_event.razorpay_subscription_id
  for update;

  if not found then
    -- Keep the durable event pending: the provider may retry after the local
    -- subscription link is saved, or an operator may replay it from the
    -- provider dashboard. The Edge Function maps this non-terminal state to 503.
    return query select 'deferred'::text, null::text, 'subscription_not_linked'::text;
    return;
  end if;

  if v_account.billing_status = 'legacy_review' then
    update private.razorpay_webhook_events
    set processing_status = 'ignored',
        processing_note = 'legacy_site_review',
        processed_at = now()
    where provider_event_id = v_event.provider_event_id;
    return query select 'ignored'::text, v_account.billing_status, 'legacy_site_review'::text;
    return;
  end if;

  v_priority := case v_event.event_type
    when 'subscription.authenticated' then 10
    when 'subscription.updated' then 15
    when 'subscription.activated' then 20
    when 'subscription.pending' then 30
    when 'payment.failed' then 30
    when 'subscription.halted' then 40
    when 'subscription.charged' then 50
    when 'payment.captured' then 50
    when 'subscription.paused' then 60
    when 'subscription.resumed' then 70
    when 'subscription.cancelled' then 80
    when 'subscription.completed' then 80
    else 0
  end;

  if v_account.last_webhook_event_at is not null
     and (
       v_event.event_created_at < v_account.last_webhook_event_at
       or (
         v_event.event_created_at = v_account.last_webhook_event_at
         and v_priority <= v_account.last_webhook_event_priority
       )
     ) then
    update private.razorpay_webhook_events
    set processing_status = 'ignored',
        processing_note = 'stale_event_order',
        processed_at = now()
    where provider_event_id = v_event.provider_event_id;
    return query select 'ignored'::text, v_account.billing_status, 'stale_event_order'::text;
    return;
  end if;

  if v_account.billing_status in ('cancelled', 'completed')
     and v_event.event_type not in ('subscription.cancelled', 'subscription.completed') then
    update private.razorpay_webhook_events
    set processing_status = 'ignored',
        processing_note = 'subscription_terminal',
        processed_at = now()
    where provider_event_id = v_event.provider_event_id;
    return query select 'ignored'::text, v_account.billing_status, 'subscription_terminal'::text;
    return;
  end if;

  v_next_status := v_account.billing_status;
  v_provider_status := v_account.razorpay_subscription_status;
  v_grace_ends_at := v_account.grace_ends_at;
  v_last_payment_at := v_account.last_payment_at;
  v_cancelled_at := v_account.cancelled_at;
  v_completed_at := v_account.completed_at;

  case v_event.event_type
    when 'subscription.authenticated' then
      if v_account.billing_status in ('trialing', 'authorization_required', 'authorized') then
        v_next_status := 'authorized';
      end if;
      v_provider_status := coalesce(v_event.provider_subscription_status, 'authenticated');
    when 'subscription.activated' then
      v_next_status := 'active';
      v_provider_status := coalesce(v_event.provider_subscription_status, 'active');
      v_grace_ends_at := null;
      if v_event.razorpay_payment_id is not null then
        v_last_payment_at := v_event.event_created_at;
      end if;
    when 'subscription.charged', 'payment.captured' then
      v_next_status := 'active';
      v_provider_status := coalesce(v_event.provider_subscription_status, 'active');
      v_last_payment_at := v_event.event_created_at;
      v_grace_ends_at := null;
    when 'subscription.pending', 'payment.failed' then
      v_grace_ends_at := coalesce(v_grace_ends_at, v_event.event_created_at + interval '3 days');
      v_next_status := case
        when v_grace_ends_at <= now() then 'paused'
        else 'grace'
      end;
      v_provider_status := coalesce(v_event.provider_subscription_status, 'pending');
    when 'subscription.halted' then
      v_grace_ends_at := coalesce(v_grace_ends_at, v_event.event_created_at + interval '3 days');
      v_next_status := case
        when v_grace_ends_at <= now() then 'paused'
        else 'grace'
      end;
      v_provider_status := coalesce(v_event.provider_subscription_status, 'halted');
    when 'subscription.paused' then
      v_next_status := 'paused';
      v_provider_status := coalesce(v_event.provider_subscription_status, 'paused');
    when 'subscription.resumed' then
      v_next_status := 'active';
      v_provider_status := coalesce(v_event.provider_subscription_status, 'active');
      v_grace_ends_at := null;
    when 'subscription.cancelled' then
      v_next_status := 'cancelled';
      v_provider_status := coalesce(v_event.provider_subscription_status, 'cancelled');
      v_cancelled_at := v_event.event_created_at;
    when 'subscription.completed' then
      v_next_status := 'completed';
      v_provider_status := coalesce(v_event.provider_subscription_status, 'completed');
      v_completed_at := v_event.event_created_at;
    when 'subscription.updated' then
      v_provider_status := coalesce(v_event.provider_subscription_status, v_provider_status);
  end case;

  update public.site_billing_accounts b
  set billing_status = v_next_status,
      razorpay_subscription_status = v_provider_status,
      billing_period_start = coalesce(v_event.billing_period_start, b.billing_period_start),
      billing_period_end = coalesce(v_event.billing_period_end, b.billing_period_end),
      grace_ends_at = v_grace_ends_at,
      last_payment_at = v_last_payment_at,
      cancelled_at = v_cancelled_at,
      completed_at = v_completed_at,
      cancel_at_period_end = case
        when v_event.event_type in ('subscription.cancelled', 'subscription.completed') then false
        else b.cancel_at_period_end
      end,
      last_webhook_event_at = v_event.event_created_at,
      last_webhook_event_id = v_event.provider_event_id,
      last_webhook_event_priority = v_priority,
      updated_at = now()
  where b.project_id = v_account.project_id;

  update private.razorpay_webhook_events
  set processing_status = 'processed',
      processing_note = null,
      processed_at = now()
  where provider_event_id = v_event.provider_event_id;

  return query select 'processed'::text, v_next_status, null::text;
end;
$$;
