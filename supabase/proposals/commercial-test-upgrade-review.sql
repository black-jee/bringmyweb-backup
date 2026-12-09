-- Review-only commercial Test Mode upgrade pricing. No charge, reservation, or entitlement mutation.
-- Depends on all prior commercial proposals including verified refunds and short campaigns.
-- 90-day or annual targets use the current standard price, never an introductory or private offer.
-- Credit only proven unused purchased time, including queued early-renewal segments.
-- Historical legacy predecessors whose unused paid amount cannot be proven are held for review.
create function private.commercial_test_upgrade_segment_credit(
 p_amount_minor integer,p_start timestamptz,p_end timestamptz,p_as_of timestamptz
) returns bigint language plpgsql immutable set search_path='' as $$
declare duration_seconds numeric; remaining_seconds numeric;
begin
 if p_amount_minor is null or p_amount_minor<=0 or p_start is null or p_end is null
 or p_as_of is null or not isfinite(p_start) or not isfinite(p_end) or not isfinite(p_as_of)
 or p_end<=p_start then raise exception 'commercial_upgrade_credit_input_invalid' using errcode='22023'; end if;
 duration_seconds:=extract(epoch from p_end-p_start);
 remaining_seconds:=greatest(0,extract(epoch from p_end-greatest(p_start,p_as_of)));
 return floor(p_amount_minor::numeric*remaining_seconds/duration_seconds)::bigint;
end $$;
revoke all on function private.commercial_test_upgrade_segment_credit(integer,timestamptz,timestamptz,timestamptz) from public,anon,authenticated,service_role;

create function public.commercial_test_review_upgrade(p_project uuid,p_target_days integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); as_of timestamptz; b public.site_billing_accounts%rowtype;
 pub public.site_publications%rowtype; v public.site_versions%rowtype;
 c private.commercial_test_settlements%rowtype; t private.commercial_test_order_terms%rowtype;
 o private.site_test_payment_orders%rowtype; price private.commercial_price_revisions%rowtype;
 provider text; seen uuid[]:='{}'; expected_end timestamptz; credit bigint:=0; piece bigint;
 segments jsonb:='[]'; target_end timestamptz; captures int; exact_capture bool;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 if p_project is null then raise exception 'commercial_upgrade_project_required' using errcode='22023'; end if;
 if p_target_days is null or p_target_days not in (90,365) then raise exception 'commercial_upgrade_target_unavailable';end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||p_project::text,0));
 -- Reuse the account-level barrier: no competing financial intent may alter the source.
 perform private.commercial_test_assert_new_intent(actor,p_project,null);
 select * into b from public.site_billing_accounts x where x.project_id=p_project and x.owner_user_id=actor for share;
 if not found or b.pricing_version is distinct from 'bmw-commercial-test-v1' or b.billing_plan_id is null or b.billing_plan_id not in ('commercial_test_monthly','commercial_test_flex','commercial_test_90d') or (b.billing_plan_id='commercial_test_90d' and p_target_days<>365) then
   raise exception 'commercial_upgrade_source_not_eligible' using errcode='55000';
 end if;
 if not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=actor and not a.needs_review) then
   raise exception 'commercial_upgrade_acquisition_review_required' using errcode='55000';
 end if;
 select * into pub from public.site_publications x where x.project_id=p_project and x.owner_user_id=actor and x.is_published for share;
 if not found then raise exception 'commercial_upgrade_publication_required' using errcode='55000'; end if;
 select * into v from public.site_versions x where x.id=pub.version_id and x.project_id=p_project and x.owner_user_id=actor;
 if not found then raise exception 'commercial_upgrade_template_mismatch' using errcode='55000'; end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||v.package_id||':'||p_target_days::text,0));
 select * into price from private.commercial_price_revisions x where x.package_id=v.package_id and x.days=p_target_days order by x.revision desc limit 1 for share;
 if not found then raise exception 'commercial_upgrade_target_unavailable' using errcode='55000'; end if;
 as_of:=clock_timestamp();
 if private.test_checkout_state(p_project,actor,as_of) is distinct from 'active'
 or not private.site_legal_public_access_allowed(p_project)
 or not private.site_legal_action_allowed(actor,p_project,null,null) then
   raise exception 'commercial_upgrade_source_not_eligible' using errcode='55000';
 end if;
 target_end:=as_of+make_interval(hours=>p_target_days*24);
 if b.billing_period_end is null or b.billing_period_end>=target_end then raise exception 'commercial_upgrade_would_not_extend_access' using errcode='55000'; end if;
 provider:=b.razorpay_order_id;
 expected_end:=b.billing_period_end;
 loop
   select * into c from private.commercial_test_settlements x where x.provider_order_id=provider;
   if not found then raise exception 'commercial_upgrade_prior_period_requires_review' using errcode='55000'; end if;
   if c.order_id=any(seen) or cardinality(seen)>=32 or c.expires_at is distinct from expected_end then
     raise exception 'commercial_upgrade_period_chain_invalid' using errcode='55000';
   end if;
   seen:=array_append(seen,c.order_id);
   select * into strict t from private.commercial_test_order_terms x where x.order_id=c.order_id;
   select * into strict o from private.site_test_payment_orders x where x.id=c.order_id;
   if t.account_id is distinct from actor or t.project_id is distinct from p_project or t.package_id is distinct from v.package_id
   or t.payment_mode<>'test' or t.currency<>'INR' or o.currency<>'INR'
   or o.owner_user_id is distinct from actor or o.project_id is distinct from p_project
   or o.commercial_terms_id is distinct from t.order_id or o.client_request_id is distinct from t.request_id
   or o.amount_minor is distinct from t.amount_minor or o.plan_id is distinct from t.plan_id
   or o.duration_days is distinct from t.duration_days or c.duration_days is distinct from t.duration_days
   or o.status<>'paid' or o.verification_status<>'verified' or o.webhook_status<>'processed' or o.replaced_by is not null
   or o.provider_order_id is distinct from c.provider_order_id or o.provider_payment_id is distinct from c.provider_payment_id
   or o.paid_at is distinct from c.paid_at or c.paid_at>as_of
   or o.finalized_version_id is distinct from c.version_id or o.finalized_published_at is null
   or c.expires_at is distinct from c.starts_at+make_interval(hours=>c.duration_days*24)
   then raise exception 'commercial_upgrade_source_evidence_invalid' using errcode='55000'; end if;
   select count(distinct e.provider_payment_id)::int,
     coalesce(bool_or(e.provider_payment_id=c.provider_payment_id and e.processing_status='processed' and e.processed_at<=as_of and e.event_created_at<=as_of),false)
   into captures,exact_capture from private.site_test_payment_webhook_events e
    where e.order_id=o.id and e.verification_source in ('webhook','checkout_api','reconciliation_api') and e.processing_status in ('received','processed');
   if captures<>1 or not exact_capture then raise exception 'commercial_upgrade_source_evidence_invalid' using errcode='55000'; end if;
   -- Review-only: provider inventory and dispute completeness are not established.
   -- Do not credit a known refund or a payment flagged for reconciliation.
   if exists(select 1 from private.site_customer_support_tickets k where k.owner_user_id=actor and k.test_refund_payment_id=c.provider_payment_id)
   or exists(select 1 from private.commercial_test_verified_refunds f where f.order_id=c.order_id)
   then raise exception 'commercial_upgrade_refund_review_required' using errcode='55000'; end if;
   if c.duration_days>=p_target_days then raise exception 'commercial_upgrade_target_not_longer';end if;
   piece:=private.commercial_test_upgrade_segment_credit(t.amount_minor,c.starts_at,c.expires_at,as_of);
   credit:=credit+piece;
   segments:=segments||jsonb_build_array(jsonb_build_object('order_id',c.order_id,'amount_minor',t.amount_minor,
     'starts_at',c.starts_at,'expires_at',c.expires_at,'unused_credit_minor',piece));
   -- Previous purchased segment only contributes if it has not ended.
   -- A null prior link with a future start can be unused free trial time, never cash credit.
   exit when c.starts_at<=as_of or c.prior_provider_order_id is null;
   if c.prior_expires_at is distinct from c.starts_at then raise exception 'commercial_upgrade_period_chain_invalid' using errcode='55000'; end if;
   provider:=c.prior_provider_order_id;
   expected_end:=c.starts_at;
 end loop;
 if credit>=price.standard_minor then raise exception 'commercial_upgrade_credit_requires_review' using errcode='55000'; end if;
 return jsonb_build_object('review_only',true,'payment_enabled',false,'currency','INR','project_id',p_project,
   'package_id',v.package_id,'package_version',v.package_version,'schema_version',v.schema_version,'published_version_id',pub.version_id,
   'source_plan_id',b.billing_plan_id,'source_expires_at',b.billing_period_end,'source_order_id',seen[1],
   'target_plan_id',case when p_target_days=90 then 'commercial_test_90d' else 'commercial_test_365d' end,'target_days',p_target_days,'target_revision',price.revision,'target_amount_minor',price.standard_minor,
   'unused_credit_minor',credit,'amount_due_minor',price.standard_minor-credit,'credit_segments',segments,
   'quote_as_of',as_of,'illustrative_target_expires_at',target_end,'commission_minor',0,
   'requires_verified_refund_check',true);
end $$;
revoke all on function public.commercial_test_review_upgrade(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_review_upgrade(uuid,integer) to authenticated;
-- Compatibility wrapper for the existing annual-only review fixture.
create function public.commercial_test_review_upgrade(p_project uuid) returns jsonb language sql security invoker set search_path='' as $$select public.commercial_test_review_upgrade(p_project,365)$$;
revoke all on function public.commercial_test_review_upgrade(uuid) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_review_upgrade(uuid) to authenticated;
