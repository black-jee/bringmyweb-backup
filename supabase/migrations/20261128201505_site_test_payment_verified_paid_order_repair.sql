-- Allow recovery of a previously verified paid Test Mode order when the
-- payment verification committed but the publication/entitlement transaction
-- did not. Preserve the original paid timestamp; do not grant a fresh term
-- merely because reconciliation runs later.
do $repair$
declare
  v_definition text;
  v_old text := $old$
  if v_verified_paid_repair then
    if not v_has_billing or v_existing_billing.billing_status<>'active'
       or v_existing_billing.razorpay_order_id is distinct from v_order.provider_order_id
       or v_existing_billing.razorpay_payment_id is distinct from p_provider_payment_id
       or v_existing_billing.billing_period_end is null
       or v_existing_billing.billing_period_end<=v_now then
      raise exception 'test_payment_paid_order_reconciliation_required' using errcode='55000';
    end if;
  elsif v_has_billing then
$old$;
  v_new text := $new$
  if v_verified_paid_repair then
    -- A provider-verified paid order may be repaired when its publication or
    -- entitlement write was interrupted. Anchor the entitlement to the
    -- original successful payment timestamp; never grant a fresh 90 days
    -- merely because reconciliation happened later.
    v_now := coalesce(v_order.paid_at, v_order.checkout_verified_at, v_now);
    if v_now + make_interval(days => v_order.duration_days) <= statement_timestamp() then
      raise exception 'test_payment_paid_order_entitlement_expired' using errcode='55000';
    end if;
    if v_has_billing and (
      v_existing_billing.billing_status <> 'active'
      or v_existing_billing.razorpay_order_id is distinct from v_order.provider_order_id
      or v_existing_billing.razorpay_payment_id is distinct from p_provider_payment_id
      or v_existing_billing.billing_period_end is null
      or v_existing_billing.billing_period_end <= statement_timestamp()
    ) then
      raise exception 'test_payment_paid_order_reconciliation_required' using errcode='55000';
    end if;
  elsif v_has_billing then
$new$;
begin
  v_definition := pg_get_functiondef('public.complete_site_test_payment_order(text,text,integer,text)'::regprocedure);
  if strpos(v_definition, v_old) = 0 then
    raise exception 'expected_paid_order_repair_guard_not_found';
  end if;
  v_definition := replace(v_definition, v_old, v_new);
  execute v_definition;
end
$repair$;
