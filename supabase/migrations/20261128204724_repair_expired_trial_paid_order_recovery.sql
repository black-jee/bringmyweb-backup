-- Let a previously verified paid order recover after the 24-hour trial's
-- expiry worker has paused/unpublished the same site. Only the exact trial-only
-- billing row is eligible; any payment/subscription references still block it.
begin;

do $repair$
declare
  v_definition text;
  v_old text;
  v_new text;
begin
  v_definition := pg_get_functiondef(
    'public.complete_site_test_payment_order(text,text,integer,text)'::regprocedure
  );

  v_old := $old$
      elsif v_existing_billing.billing_status = 'trialing'
         and v_existing_billing.first_published_at is not null
$old$;
  v_new := $new$
      elsif v_existing_billing.billing_status in ('trialing','paused')
         and (v_existing_billing.billing_status <> 'paused'
              or v_existing_billing.trial_ends_at <= statement_timestamp())
         and v_existing_billing.first_published_at is not null
$new$;
  if strpos(v_definition, v_old) = 0 then
    if strpos(v_definition, 'billing_status in (''trialing'',''paused'')') > 0 then
      return;
    end if;
    raise exception 'paid_trial_expiry_recovery_anchor_not_found';
  end if;
  v_definition := replace(v_definition, v_old, v_new);

  v_old := $old$
      razorpay_plan_id=null, razorpay_subscription_status=null, updated_at=v_now
$old$;
  v_new := $new$
      razorpay_plan_id=null, razorpay_subscription_status=null, updated_at=statement_timestamp()
$new$;
  if strpos(v_definition, v_old) = 0 then
    raise exception 'paid_trial_recovery_updated_at_anchor_not_found';
  end if;
  v_definition := replace(v_definition, v_old, v_new);

  execute v_definition;
end
$repair$;

commit;
