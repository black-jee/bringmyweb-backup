-- DISPOSABLE PG17 only, invoked after the capture/refund read proof.
-- Exact catalog checks, unique/PK and internal financial FKs, and immutable
-- evidence triggers. External parent FKs and a scoped write-guard phase are included separately.
-- Remaining trigger trees and exact auth schema are not fully replayed.
do $$begin if current_database()<>'bringmyweb_acl_fixture' or current_setting('server_version_num')::int not between 170000 and 179999 or to_regclass('private.finance_v2_refunds') is null then raise exception 'Disposable financial parent required';end if;end$$;
savepoint financial_constraints;
truncate private."commercial_test_settlements",private."commercial_test_refund_entitlement_release",private."site_test_payment_orders",private."commercial_test_upgrade_settlements",private."commercial_test_upgrade_activations",private."finance_v2_orders",private."finance_v2_refunds",private."finance_v2_settlements",private."site_test_payment_webhook_events",private."site_test_payment_upgrade_orders",private."site_test_payment_upgrade_webhook_events",private."commercial_test_order_terms",private."commercial_test_upgrade_credit_consumptions",private."finance_v2_captures",private."finance_v2_provider_orders",private."commercial_test_upgrade_captures",private."commercial_test_upgrade_provider_orders",private."finance_v2_refund_access_adjustments",private."commercial_test_verified_refunds",private."commercial_test_upgrade_verified_refunds",private."commercial_test_dispute_events";
alter table private."commercial_test_dispute_events" add constraint "commercial_test_dispute_events_capture_minor_check" CHECK (capture_minor >= 1 AND capture_minor <= 10000000);
alter table private."commercial_test_dispute_events" add constraint "commercial_test_dispute_events_check" CHECK (disputed_minor >= 1 AND disputed_minor <= capture_minor);
alter table private."commercial_test_dispute_events" add constraint "commercial_test_dispute_events_check1" CHECK (deducted_minor >= 0 AND deducted_minor <= capture_minor);
alter table private."commercial_test_dispute_events" add constraint "commercial_test_dispute_events_check2" CHECK (isfinite(provider_event_at) AND provider_event_at <= recorded_at);
alter table private."commercial_test_dispute_events" add constraint "commercial_test_dispute_events_check3" CHECK (event_kind = 'created'::text AND provider_status = 'open'::text OR event_kind = 'action_required'::text AND provider_status = 'open'::text OR event_kind = 'under_review'::text AND provider_status = 'under_review'::text OR event_kind = 'won'::text AND provider_status = 'won'::text OR event_kind = 'lost'::text AND provider_status = 'lost'::text OR event_kind = 'closed'::text AND provider_status = 'closed'::text);
alter table private."commercial_test_dispute_events" add constraint "commercial_test_dispute_events_currency_check" CHECK (currency = 'INR'::text);
alter table private."commercial_test_dispute_events" add constraint "commercial_test_dispute_events_dispute_id_check" CHECK (dispute_id ~ '^disp_[A-Za-z0-9_-]{1,120}$'::text);
alter table private."commercial_test_dispute_events" add constraint "commercial_test_dispute_events_event_id_check" CHECK (length(event_id) >= 1 AND length(event_id) <= 200);
alter table private."commercial_test_dispute_events" add constraint "commercial_test_dispute_events_lane_check" CHECK (lane = ANY (ARRAY['ordinary'::text, 'upgrade'::text]));
alter table private."commercial_test_dispute_events" add constraint "commercial_test_dispute_events_payload_sha256_check" CHECK (payload_sha256 ~ '^[a-f0-9]{64}$'::text);
alter table private."commercial_test_dispute_events" add constraint "commercial_test_dispute_events_pkey" PRIMARY KEY (event_id);
alter table private."commercial_test_order_terms" add constraint "commercial_terms_exact_kind" CHECK ((price_reason = ANY (ARRAY['personal'::text, 'introductory'::text, 'standard'::text])) AND flex_daily_minor IS NULL AND exception_discount_bps IS NULL AND amount_minor >= 50000 AND amount_minor <= 10000000 AND renewal_minor >= amount_minor AND (plan_id = 'commercial_test_90d'::text AND duration_days = 90 OR plan_id = 'commercial_test_365d'::text AND duration_days = 365) OR price_reason = 'flex'::text AND exception_discount_bps IS NULL AND plan_id = 'commercial_test_flex'::text AND flex_daily_minor IS NOT NULL AND flex_daily_minor >= 1000 AND flex_daily_minor <= 10000 AND duration_days >= 1 AND duration_days <= 30 AND amount_minor = (duration_days * flex_daily_minor) AND renewal_minor = amount_minor AND offer_id IS NULL OR price_reason = 'exceptional'::text AND flex_daily_minor IS NULL AND exception_discount_bps IS NOT NULL AND exception_discount_bps >= 1 AND exception_discount_bps <= 9000 AND renewal_minor >= 50000 AND renewal_minor <= 10000000 AND amount_minor::numeric = ceil(renewal_minor::numeric * (10000 - exception_discount_bps)::numeric / 10000::numeric) AND (plan_id = 'commercial_test_90d'::text AND duration_days = 90 OR plan_id = 'commercial_test_365d'::text AND duration_days = 365) OR price_reason = 'monthly'::text AND plan_id = 'commercial_test_monthly'::text AND duration_days = 30 AND flex_daily_minor IS NULL AND exception_discount_bps IS NULL AND offer_id IS NULL AND amount_minor = renewal_minor AND amount_minor >= 1000 AND amount_minor <= 10000000);
alter table private."commercial_test_order_terms" add constraint "commercial_terms_offer_identity" CHECK ((price_reason = ANY (ARRAY['personal'::text, 'exceptional'::text])) = (offer_id IS NOT NULL));
alter table private."commercial_test_order_terms" add constraint "commercial_test_order_terms_currency_check" CHECK (currency = 'INR'::text);
alter table private."commercial_test_order_terms" add constraint "commercial_test_order_terms_order_id_plan_id_amount_minor_c_key" UNIQUE (order_id, plan_id, amount_minor, currency, duration_days);
alter table private."commercial_test_order_terms" add constraint "commercial_test_order_terms_payment_mode_check" CHECK (payment_mode = 'test'::text);
alter table private."commercial_test_order_terms" add constraint "commercial_test_order_terms_pkey" PRIMARY KEY (order_id);
alter table private."commercial_test_order_terms" add constraint "commercial_test_order_terms_reservation_id_key" UNIQUE (reservation_id);
alter table private."commercial_test_refund_entitlement_release" add constraint "commercial_test_refund_entitlement_release_pkey" PRIMARY KEY (singleton);
alter table private."commercial_test_refund_entitlement_release" add constraint "commercial_test_refund_entitlement_release_singleton_check" CHECK (singleton);
alter table private."commercial_test_settlements" add constraint "commercial_test_settlements_check" CHECK (coverage_starts_at <= paid_at);
alter table private."commercial_test_settlements" add constraint "commercial_test_settlements_check1" CHECK ((prior_provider_order_id IS NULL) = (prior_expires_at IS NULL));
alter table private."commercial_test_settlements" add constraint "commercial_test_settlements_check2" CHECK (prior_expires_at IS NULL OR prior_provider_order_id <> provider_order_id AND prior_expires_at > paid_at AND starts_at = prior_expires_at);
alter table private."commercial_test_settlements" add constraint "commercial_test_settlements_check3" CHECK (starts_at >= paid_at);
alter table private."commercial_test_settlements" add constraint "commercial_test_settlements_check4" CHECK (expires_at = (starts_at + make_interval(hours => duration_days * 24)));
alter table private."commercial_test_settlements" add constraint "commercial_test_settlements_duration_days_check" CHECK (duration_days >= 1 AND duration_days <= 30 OR (duration_days = ANY (ARRAY[90, 365])));
alter table private."commercial_test_settlements" add constraint "commercial_test_settlements_pkey" PRIMARY KEY (order_id);
alter table private."commercial_test_settlements" add constraint "commercial_test_settlements_provider_order_id_key" UNIQUE (provider_order_id);
alter table private."commercial_test_settlements" add constraint "commercial_test_settlements_provider_payment_id_key" UNIQUE (provider_payment_id);
alter table private."commercial_test_upgrade_activations" add constraint "commercial_test_upgrade_activations_clearance_id_key" UNIQUE (clearance_id);
alter table private."commercial_test_upgrade_activations" add constraint "commercial_test_upgrade_activations_pkey" PRIMARY KEY (reservation_id);
alter table private."commercial_test_upgrade_activations" add constraint "commercial_upgrade_receipt_requires_billing" TRIGGER DEFERRABLE INITIALLY DEFERRED;
alter table private."commercial_test_upgrade_captures" add constraint "commercial_test_upgrade_captures_amount_minor_check" CHECK (amount_minor >= 1 AND amount_minor <= 10000000);
alter table private."commercial_test_upgrade_captures" add constraint "commercial_test_upgrade_captures_check" CHECK (isfinite(provider_captured_at) AND provider_captured_at <= verified_at);
alter table private."commercial_test_upgrade_captures" add constraint "commercial_test_upgrade_captures_currency_check" CHECK (currency = 'INR'::text);
alter table private."commercial_test_upgrade_captures" add constraint "commercial_test_upgrade_captures_pkey" PRIMARY KEY (reservation_id);
alter table private."commercial_test_upgrade_captures" add constraint "commercial_test_upgrade_captures_provider_payment_id_check" CHECK (provider_payment_id ~ '^pay_[A-Za-z0-9_-]{1,120}$'::text);
alter table private."commercial_test_upgrade_captures" add constraint "commercial_test_upgrade_captures_provider_payment_id_key" UNIQUE (provider_payment_id);
alter table private."commercial_test_upgrade_credit_consumptions" add constraint "commercial_test_upgrade_credit_consu_reservation_id_ordinal_key" UNIQUE (reservation_id, ordinal);
alter table private."commercial_test_upgrade_credit_consumptions" add constraint "commercial_test_upgrade_credit_consum_source_amount_minor_check" CHECK (source_amount_minor > 0);
alter table private."commercial_test_upgrade_credit_consumptions" add constraint "commercial_test_upgrade_credit_consumptions_check" CHECK (credit_minor >= 0 AND credit_minor <= source_amount_minor);
alter table private."commercial_test_upgrade_credit_consumptions" add constraint "commercial_test_upgrade_credit_consumptions_check1" CHECK (isfinite(source_starts_at) AND isfinite(source_expires_at) AND source_expires_at > source_starts_at);
alter table private."commercial_test_upgrade_credit_consumptions" add constraint "commercial_test_upgrade_credit_consumptions_ordinal_check" CHECK (ordinal >= 1 AND ordinal <= 32);
alter table private."commercial_test_upgrade_credit_consumptions" add constraint "commercial_test_upgrade_credit_consumptions_pkey" PRIMARY KEY (source_order_id);
alter table private."commercial_test_upgrade_credit_consumptions" add constraint "commercial_upgrade_credit_complete" TRIGGER DEFERRABLE INITIALLY DEFERRED;
alter table private."commercial_test_upgrade_provider_orders" add constraint "commercial_test_upgrade_provider_orders_amount_minor_check" CHECK (amount_minor >= 1 AND amount_minor <= 10000000);
alter table private."commercial_test_upgrade_provider_orders" add constraint "commercial_test_upgrade_provider_orders_currency_check" CHECK (currency = 'INR'::text);
alter table private."commercial_test_upgrade_provider_orders" add constraint "commercial_test_upgrade_provider_orders_pkey" PRIMARY KEY (reservation_id);
alter table private."commercial_test_upgrade_provider_orders" add constraint "commercial_test_upgrade_provider_orders_provider_order_id_check" CHECK (provider_order_id ~ '^order_[A-Za-z0-9_-]{1,120}$'::text);
alter table private."commercial_test_upgrade_provider_orders" add constraint "commercial_test_upgrade_provider_orders_provider_order_id_key" UNIQUE (provider_order_id);
alter table private."commercial_test_upgrade_settlements" add constraint "commercial_test_upgrade_settlements_captured_minor_check" CHECK (captured_minor > 0);
alter table private."commercial_test_upgrade_settlements" add constraint "commercial_test_upgrade_settlements_check" CHECK (target_amount_minor = (consumed_credit_minor + captured_minor));
alter table private."commercial_test_upgrade_settlements" add constraint "commercial_test_upgrade_settlements_check1" CHECK (isfinite(starts_at) AND isfinite(expires_at) AND expires_at = (starts_at + make_interval(hours => target_days * 24)));
alter table private."commercial_test_upgrade_settlements" add constraint "commercial_test_upgrade_settlements_consumed_credit_minor_check" CHECK (consumed_credit_minor > 0);
alter table private."commercial_test_upgrade_settlements" add constraint "commercial_test_upgrade_settlements_currency_check" CHECK (currency = 'INR'::text);
alter table private."commercial_test_upgrade_settlements" add constraint "commercial_test_upgrade_settlements_pkey" PRIMARY KEY (reservation_id);
alter table private."commercial_test_upgrade_settlements" add constraint "commercial_test_upgrade_settlements_provider_order_id_key" UNIQUE (provider_order_id);
alter table private."commercial_test_upgrade_settlements" add constraint "commercial_test_upgrade_settlements_provider_payment_id_key" UNIQUE (provider_payment_id);
alter table private."commercial_test_upgrade_settlements" add constraint "commercial_test_upgrade_settlements_target_amount_minor_check" CHECK (target_amount_minor >= 50000 AND target_amount_minor <= 10000000);
alter table private."commercial_test_upgrade_settlements" add constraint "commercial_test_upgrade_settlements_target_days_check" CHECK (target_days = ANY (ARRAY[90, 365]));
alter table private."commercial_test_upgrade_settlements" add constraint "commercial_test_upgrade_settlements_target_revision_check" CHECK (target_revision > 0);
alter table private."commercial_test_upgrade_settlements" add constraint "commercial_upgrade_ledger_requires_activation" TRIGGER DEFERRABLE INITIALLY DEFERRED;
alter table private."commercial_test_upgrade_settlements" add constraint "commercial_upgrade_settlement_complete" TRIGGER DEFERRABLE INITIALLY DEFERRED;
alter table private."commercial_test_upgrade_verified_refunds" add constraint "commercial_test_upgrade_verified_refunds_amount_minor_check" CHECK (amount_minor >= 1 AND amount_minor <= 10000000);
alter table private."commercial_test_upgrade_verified_refunds" add constraint "commercial_test_upgrade_verified_refunds_check" CHECK (isfinite(provider_created_at) AND provider_created_at <= recorded_at);
alter table private."commercial_test_upgrade_verified_refunds" add constraint "commercial_test_upgrade_verified_refunds_currency_check" CHECK (currency = 'INR'::text);
alter table private."commercial_test_upgrade_verified_refunds" add constraint "commercial_test_upgrade_verified_refunds_pkey" PRIMARY KEY (refund_id);
alter table private."commercial_test_upgrade_verified_refunds" add constraint "commercial_test_upgrade_verified_refunds_refund_id_check" CHECK (refund_id ~ '^rfnd_[A-Za-z0-9_-]{1,120}$'::text);
alter table private."commercial_test_verified_refunds" add constraint "commercial_test_verified_refunds_amount_minor_check" CHECK (amount_minor >= 1 AND amount_minor <= 10000000);
alter table private."commercial_test_verified_refunds" add constraint "commercial_test_verified_refunds_check" CHECK (provider_created_at <= first_verified_at);
alter table private."commercial_test_verified_refunds" add constraint "commercial_test_verified_refunds_currency_check" CHECK (currency = 'INR'::text);
alter table private."commercial_test_verified_refunds" add constraint "commercial_test_verified_refunds_pkey" PRIMARY KEY (refund_id);
alter table private."commercial_test_verified_refunds" add constraint "commercial_test_verified_refunds_provider_payment_id_check" CHECK (provider_payment_id ~ '^pay_[A-Za-z0-9_-]{1,120}$'::text);
alter table private."commercial_test_verified_refunds" add constraint "commercial_test_verified_refunds_refund_id_check" CHECK (refund_id ~ '^rfnd_[A-Za-z0-9_-]{1,120}$'::text);
alter table private."finance_v2_captures" add constraint "finance_v2_captures_amount_minor_check" CHECK (amount_minor >= 1000 AND amount_minor <= 10000000);
alter table private."finance_v2_captures" add constraint "finance_v2_captures_currency_check" CHECK (currency = 'INR'::text);
alter table private."finance_v2_captures" add constraint "finance_v2_captures_evidence_sha256_check" CHECK (evidence_sha256 ~ '^[a-f0-9]{64}$'::text);
alter table private."finance_v2_captures" add constraint "finance_v2_captures_pkey" PRIMARY KEY (order_id);
alter table private."finance_v2_captures" add constraint "finance_v2_captures_provider_order_id_key" UNIQUE (provider_order_id);
alter table private."finance_v2_captures" add constraint "finance_v2_captures_provider_payment_id_check" CHECK (provider_payment_id ~ '^pay_[A-Za-z0-9_-]{1,120}$'::text);
alter table private."finance_v2_captures" add constraint "finance_v2_captures_provider_payment_id_key" UNIQUE (provider_payment_id);
alter table private."finance_v2_orders" add constraint "finance_v2_billing_snapshot_required" TRIGGER DEFERRABLE INITIALLY DEFERRED;
alter table private."finance_v2_orders" add constraint "finance_v2_orders_account_id_request_id_key" UNIQUE (account_id, request_id);
alter table private."finance_v2_orders" add constraint "finance_v2_orders_affiliate_bps_check" CHECK (affiliate_bps >= 0 AND affiliate_bps <= 5000);
alter table private."finance_v2_orders" add constraint "finance_v2_orders_amount_minor_check" CHECK (amount_minor >= 1000 AND amount_minor <= 10000000);
alter table private."finance_v2_orders" add constraint "finance_v2_orders_check" CHECK (regular_minor >= amount_minor AND regular_minor <= 10000000);
alter table private."finance_v2_orders" add constraint "finance_v2_orders_check1" CHECK ((status = 'cancelled'::text) = (cancelled_at IS NOT NULL));
alter table private."finance_v2_orders" add constraint "finance_v2_orders_currency_check" CHECK (currency = 'INR'::text);
alter table private."finance_v2_orders" add constraint "finance_v2_orders_draft_revision_check" CHECK (draft_revision > 0);
alter table private."finance_v2_orders" add constraint "finance_v2_orders_duration_days_check" CHECK (duration_days >= 1 AND duration_days <= 3650);
alter table private."finance_v2_orders" add constraint "finance_v2_orders_package_id_check" CHECK (package_id = ANY (ARRAY['tpl_biostudio_v1'::text, 'tpl_skillbridge_education_v1'::text]));
alter table private."finance_v2_orders" add constraint "finance_v2_orders_payment_mode_check" CHECK (payment_mode = 'test'::text);
alter table private."finance_v2_orders" add constraint "finance_v2_orders_pkey" PRIMARY KEY (id);
alter table private."finance_v2_orders" add constraint "finance_v2_orders_price_reason_check" CHECK (price_reason = ANY (ARRAY['regular'::text, 'first_purchase'::text, 'personal_offer'::text]));
alter table private."finance_v2_orders" add constraint "finance_v2_orders_status_check" CHECK (status = ANY (ARRAY['reserved'::text, 'cancelled'::text, 'fulfilled'::text]));
alter table private."finance_v2_provider_orders" add constraint "finance_v2_provider_orders_check" CHECK ((status = ANY (ARRAY['created'::text, 'captured'::text])) = (provider_order_id IS NOT NULL));
alter table private."finance_v2_provider_orders" add constraint "finance_v2_provider_orders_pkey" PRIMARY KEY (order_id);
alter table private."finance_v2_provider_orders" add constraint "finance_v2_provider_orders_provider_order_id_check" CHECK (provider_order_id ~ '^order_[A-Za-z0-9_-]{1,120}$'::text);
alter table private."finance_v2_provider_orders" add constraint "finance_v2_provider_orders_provider_order_id_key" UNIQUE (provider_order_id);
alter table private."finance_v2_provider_orders" add constraint "finance_v2_provider_orders_receipt_check" CHECK (receipt ~ '^fv2_[0-9a-f]{32}$'::text);
alter table private."finance_v2_provider_orders" add constraint "finance_v2_provider_orders_receipt_key" UNIQUE (receipt);
alter table private."finance_v2_provider_orders" add constraint "finance_v2_provider_orders_status_check" CHECK (status = ANY (ARRAY['requesting'::text, 'provider_unknown'::text, 'created'::text, 'captured'::text]));
alter table private."finance_v2_refund_access_adjustments" add constraint "finance_v2_refund_access_adjustments_check" CHECK (original_end > original_start);
alter table private."finance_v2_refund_access_adjustments" add constraint "finance_v2_refund_access_adjustments_check1" CHECK (retained_end >= original_start AND retained_end <= original_end);
alter table private."finance_v2_refund_access_adjustments" add constraint "finance_v2_refund_access_adjustments_pkey" PRIMARY KEY (order_id, revision);
alter table private."finance_v2_refund_access_adjustments" add constraint "finance_v2_refund_access_adjustments_reason_check" CHECK (char_length(reason) >= 8 AND char_length(reason) <= 1000);
alter table private."finance_v2_refund_access_adjustments" add constraint "finance_v2_refund_access_adjustments_refunded_minor_check" CHECK (refunded_minor > 0);
alter table private."finance_v2_refund_access_adjustments" add constraint "finance_v2_refund_access_adjustments_revision_check" CHECK (revision > 0);
alter table private."finance_v2_refunds" add constraint "finance_v2_refunds_amount_minor_check" CHECK (amount_minor > 0);
alter table private."finance_v2_refunds" add constraint "finance_v2_refunds_currency_check" CHECK (currency = 'INR'::text);
alter table private."finance_v2_refunds" add constraint "finance_v2_refunds_evidence_sha256_check" CHECK (evidence_sha256 ~ '^[a-f0-9]{64}$'::text);
alter table private."finance_v2_refunds" add constraint "finance_v2_refunds_pkey" PRIMARY KEY (refund_id);
alter table private."finance_v2_refunds" add constraint "finance_v2_refunds_provider_created_at_check" CHECK (isfinite(provider_created_at));
alter table private."finance_v2_refunds" add constraint "finance_v2_refunds_refund_id_check" CHECK (refund_id ~ '^rfnd_[A-Za-z0-9_-]{1,120}$'::text);
alter table private."finance_v2_settlements" add constraint "finance_v2_settlements_check" CHECK (coverage_starts_at <= starts_at AND starts_at < expires_at AND fulfilled_at <= starts_at);
alter table private."finance_v2_settlements" add constraint "finance_v2_settlements_check1" CHECK (prior_order_id IS DISTINCT FROM order_id);
alter table private."finance_v2_settlements" add constraint "finance_v2_settlements_pkey" PRIMARY KEY (order_id);
alter table private."site_test_payment_orders" add constraint "site_test_order_exact_price_contract" CHECK (commercial_terms_id IS NULL AND (plan_id = 'publish_1_month'::text AND amount_minor = 30000 AND duration_days = 30 OR plan_id = 'publish_3_months'::text AND amount_minor = 70000 AND duration_days = 90 OR plan_id = 'publish_6_months'::text AND amount_minor = 120000 AND duration_days = 180) OR commercial_terms_id = id AND commercial_terms_id IS NOT NULL AND (plan_id = ANY (ARRAY['commercial_test_90d'::text, 'commercial_test_365d'::text, 'commercial_test_flex'::text, 'commercial_test_monthly'::text])));
alter table private."site_test_payment_orders" add constraint "site_test_order_terminal_detachment" CHECK ((status = ANY (ARRAY['paid'::text, 'failed'::text])) OR owner_user_id IS NOT NULL AND project_id IS NOT NULL);
alter table private."site_test_payment_orders" add constraint "site_test_payment_finalized_publication_pair_check" CHECK (finalized_version_id IS NULL AND (finalized_published_at IS NULL OR (status = ANY (ARRAY['paid'::text, 'failed'::text]))) OR finalized_version_id IS NOT NULL AND finalized_published_at IS NOT NULL);
alter table private."site_test_payment_orders" add constraint "site_test_payment_orders_currency_check" CHECK (currency = 'INR'::text);
alter table private."site_test_payment_orders" add constraint "site_test_payment_orders_duplicate_event_count_check" CHECK (duplicate_event_count >= 0);
alter table private."site_test_payment_orders" add constraint "site_test_payment_orders_owner_user_id_project_id_client_re_key" UNIQUE (owner_user_id, project_id, client_request_id);
alter table private."site_test_payment_orders" add constraint "site_test_payment_orders_pkey" PRIMARY KEY (id);
alter table private."site_test_payment_orders" add constraint "site_test_payment_orders_provider_order_id_key" UNIQUE (provider_order_id);
alter table private."site_test_payment_orders" add constraint "site_test_payment_orders_provider_payment_id_key" UNIQUE (provider_payment_id);
alter table private."site_test_payment_orders" add constraint "site_test_payment_orders_receipt_key" UNIQUE (receipt);
alter table private."site_test_payment_orders" add constraint "site_test_payment_orders_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'requesting'::text, 'provider_unknown'::text, 'created'::text, 'paid'::text, 'failed'::text]));
alter table private."site_test_payment_orders" add constraint "site_test_payment_orders_verification_status_check" CHECK (verification_status = ANY (ARRAY['not_started'::text, 'pending'::text, 'verified'::text, 'failed'::text]));
alter table private."site_test_payment_orders" add constraint "site_test_payment_orders_webhook_status_check" CHECK (webhook_status = ANY (ARRAY['not_received'::text, 'received'::text, 'processed'::text, 'failed'::text]));
alter table private."site_test_payment_orders" add constraint "site_test_payment_paid_evidence_check" CHECK (status = 'paid'::text AND provider_payment_id IS NOT NULL AND paid_at IS NOT NULL AND verification_status = 'verified'::text OR status <> 'paid'::text AND paid_at IS NULL);
alter table private."site_test_payment_orders" add constraint "site_test_payment_provider_refs_check" CHECK ((status = ANY (ARRAY['pending'::text, 'requesting'::text, 'provider_unknown'::text, 'failed'::text])) AND paid_at IS NULL OR (status = ANY (ARRAY['created'::text, 'paid'::text])) AND provider_order_id IS NOT NULL);
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_payment_upgrade_ord_owner_user_id_project_id_clie_key" UNIQUE (owner_user_id, project_id, client_request_id);
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_payment_upgrade_orders_amount_due_minor_check" CHECK (amount_due_minor > 0);
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_payment_upgrade_orders_pkey" PRIMARY KEY (id);
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_payment_upgrade_orders_provider_order_id_key" UNIQUE (provider_order_id);
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_payment_upgrade_orders_provider_payment_id_key" UNIQUE (provider_payment_id);
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_payment_upgrade_orders_receipt_key" UNIQUE (receipt);
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_payment_upgrade_orders_source_amount_minor_check" CHECK (source_amount_minor = ANY (ARRAY[30000, 70000, 120000]));
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_payment_upgrade_orders_source_plan_id_check" CHECK (source_plan_id = ANY (ARRAY['publish_1_month'::text, 'publish_3_months'::text, 'publish_6_months'::text]));
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_payment_upgrade_orders_status_check" CHECK (status = ANY (ARRAY['reserved'::text, 'provider_unknown'::text, 'created'::text, 'paid'::text, 'failed'::text]));
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_payment_upgrade_orders_target_amount_minor_check" CHECK (target_amount_minor = ANY (ARRAY[30000, 70000, 120000]));
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_payment_upgrade_orders_target_duration_days_check" CHECK (target_duration_days = ANY (ARRAY[30, 90, 180]));
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_payment_upgrade_orders_target_plan_id_check" CHECK (target_plan_id = ANY (ARRAY['publish_1_month'::text, 'publish_3_months'::text, 'publish_6_months'::text]));
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_payment_upgrade_orders_unused_credit_minor_check" CHECK (unused_credit_minor >= 0);
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_upgrade_amounts_consistent" CHECK (amount_due_minor = (target_amount_minor::bigint - unused_credit_minor) AND unused_credit_minor < target_amount_minor AND target_amount_minor > source_amount_minor AND (source_plan_id = 'publish_1_month'::text AND source_amount_minor = 30000 OR source_plan_id = 'publish_3_months'::text AND source_amount_minor = 70000 OR source_plan_id = 'publish_6_months'::text AND source_amount_minor = 120000) AND (target_plan_id = 'publish_1_month'::text AND target_amount_minor = 30000 AND target_duration_days = 30 OR target_plan_id = 'publish_3_months'::text AND target_amount_minor = 70000 AND target_duration_days = 90 OR target_plan_id = 'publish_6_months'::text AND target_amount_minor = 120000 AND target_duration_days = 180));
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_upgrade_paid_evidence" CHECK (status = 'paid'::text AND provider_order_id IS NOT NULL AND provider_payment_id IS NOT NULL AND paid_at IS NOT NULL OR status <> 'paid'::text AND paid_at IS NULL);
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_upgrade_period_consistent" CHECK (source_period_end > source_period_start AND quote_expires_at > quote_as_of);
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_upgrade_terminal_detachment" CHECK ((status = ANY (ARRAY['paid'::text, 'failed'::text])) OR owner_user_id IS NOT NULL AND project_id IS NOT NULL AND published_version_id IS NOT NULL);
alter table private."site_test_payment_upgrade_webhook_events" add constraint "site_test_payment_upgrade_webhook_eve_verification_source_check" CHECK (verification_source = ANY (ARRAY['webhook'::text, 'checkout_api'::text, 'reconciliation_api'::text]));
alter table private."site_test_payment_upgrade_webhook_events" add constraint "site_test_payment_upgrade_webhook_event_processing_status_check" CHECK (processing_status = ANY (ARRAY['pending'::text, 'processed'::text, 'retryable_failure'::text]));
alter table private."site_test_payment_upgrade_webhook_events" add constraint "site_test_payment_upgrade_webhook_events_check" CHECK ((processing_status = 'processed'::text) = (processed_at IS NOT NULL));
alter table private."site_test_payment_upgrade_webhook_events" add constraint "site_test_payment_upgrade_webhook_events_delivery_count_check" CHECK (delivery_count >= 1);
alter table private."site_test_payment_upgrade_webhook_events" add constraint "site_test_payment_upgrade_webhook_events_payload_sha256_check" CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'::text);
alter table private."site_test_payment_upgrade_webhook_events" add constraint "site_test_payment_upgrade_webhook_events_pkey" PRIMARY KEY (id);
alter table private."site_test_payment_upgrade_webhook_events" add constraint "site_test_payment_upgrade_webhook_events_provider_event_id_key" UNIQUE (provider_event_id);
alter table private."site_test_payment_webhook_events" add constraint "site_test_payment_webhook_events_delivery_count_check" CHECK (delivery_count > 0);
alter table private."site_test_payment_webhook_events" add constraint "site_test_payment_webhook_events_payload_sha256_check" CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'::text);
alter table private."site_test_payment_webhook_events" add constraint "site_test_payment_webhook_events_pkey" PRIMARY KEY (provider_event_id);
alter table private."site_test_payment_webhook_events" add constraint "site_test_payment_webhook_events_processing_status_check" CHECK (processing_status = ANY (ARRAY['received'::text, 'processed'::text, 'failed'::text]));
alter table private."site_test_payment_webhook_events" add constraint "site_test_payment_webhook_events_verification_source_check" CHECK (verification_source = ANY (ARRAY['webhook'::text, 'checkout_api'::text, 'reconciliation_api'::text]));
CREATE UNIQUE INDEX finance_v2_one_open_order_per_site ON private.finance_v2_orders USING btree (account_id, project_id) WHERE (status = 'reserved'::text);
CREATE UNIQUE INDEX site_test_payment_one_open_intent_uidx ON private.site_test_payment_orders USING btree (owner_user_id, project_id) WHERE (status = ANY (ARRAY['pending'::text, 'requesting'::text, 'provider_unknown'::text, 'created'::text]));
CREATE UNIQUE INDEX site_test_payment_one_open_upgrade_uidx ON private.site_test_payment_upgrade_orders USING btree (owner_user_id, project_id) WHERE (status = ANY (ARRAY['reserved'::text, 'provider_unknown'::text, 'created'::text]));
alter table private."commercial_test_order_terms" add constraint "commercial_test_order_terms_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.site_test_payment_orders(id) DEFERRABLE INITIALLY DEFERRED;
alter table private."commercial_test_settlements" add constraint "commercial_test_settlements_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.commercial_test_order_terms(order_id);
alter table private."commercial_test_upgrade_activations" add constraint "commercial_test_upgrade_activations_reservation_id_fkey" FOREIGN KEY (reservation_id) REFERENCES private.commercial_test_upgrade_settlements(reservation_id);
alter table private."commercial_test_upgrade_captures" add constraint "commercial_test_upgrade_captures_reservation_id_fkey" FOREIGN KEY (reservation_id) REFERENCES private.commercial_test_upgrade_provider_orders(reservation_id);
alter table private."commercial_test_upgrade_credit_consumptions" add constraint "commercial_test_upgrade_credit_consumption_source_order_id_fkey" FOREIGN KEY (source_order_id) REFERENCES private.commercial_test_settlements(order_id);
alter table private."commercial_test_upgrade_credit_consumptions" add constraint "commercial_test_upgrade_credit_consumptions_reservation_id_fkey" FOREIGN KEY (reservation_id) REFERENCES private.commercial_test_upgrade_settlements(reservation_id);
alter table private."commercial_test_upgrade_settlements" add constraint "commercial_test_upgrade_settlements_reservation_id_fkey" FOREIGN KEY (reservation_id) REFERENCES private.commercial_test_upgrade_captures(reservation_id);
alter table private."commercial_test_upgrade_settlements" add constraint "commercial_test_upgrade_settlements_source_order_id_fkey" FOREIGN KEY (source_order_id) REFERENCES private.commercial_test_settlements(order_id);
alter table private."commercial_test_upgrade_verified_refunds" add constraint "commercial_test_upgrade_verified_refunds_reservation_id_fkey" FOREIGN KEY (reservation_id) REFERENCES private.commercial_test_upgrade_captures(reservation_id);
alter table private."commercial_test_verified_refunds" add constraint "commercial_test_verified_refunds_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.commercial_test_order_terms(order_id);
alter table private."finance_v2_captures" add constraint "finance_v2_captures_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.finance_v2_provider_orders(order_id);
alter table private."finance_v2_provider_orders" add constraint "finance_v2_provider_orders_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.finance_v2_orders(id);
alter table private."finance_v2_refund_access_adjustments" add constraint "finance_v2_refund_access_adjustments_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.finance_v2_orders(id);
alter table private."finance_v2_refunds" add constraint "finance_v2_refunds_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.finance_v2_captures(order_id);
alter table private."finance_v2_settlements" add constraint "finance_v2_settlements_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.finance_v2_captures(order_id);
alter table private."finance_v2_settlements" add constraint "finance_v2_settlements_prior_order_id_fkey" FOREIGN KEY (prior_order_id) REFERENCES private.finance_v2_settlements(order_id);
alter table private."site_test_payment_orders" add constraint "site_test_order_frozen_terms_fk" FOREIGN KEY (commercial_terms_id, plan_id, amount_minor, currency, duration_days) REFERENCES private.commercial_test_order_terms(order_id, plan_id, amount_minor, currency, duration_days);
alter table private."site_test_payment_orders" add constraint "site_test_payment_orders_replaced_by_fkey" FOREIGN KEY (replaced_by) REFERENCES private.site_test_payment_orders(id) ON DELETE SET NULL;
alter table private."site_test_payment_upgrade_webhook_events" add constraint "site_test_payment_upgrade_webhook_events_upgrade_order_id_fkey" FOREIGN KEY (upgrade_order_id) REFERENCES private.site_test_payment_upgrade_orders(id) ON DELETE RESTRICT;
alter table private."site_test_payment_webhook_events" add constraint "site_test_payment_webhook_events_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.site_test_payment_orders(id) ON DELETE RESTRICT;
CREATE OR REPLACE FUNCTION private.commercial_test_immutable_evidence()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 raise exception 'commercial_frozen_evidence_immutable' using errcode='55000';
end $function$;
revoke all on function private.commercial_test_immutable_evidence() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.finance_v2_refund_commission_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin raise exception 'refund_commission_history_immutable' using errcode='55000';end $function$;
revoke all on function private.finance_v2_refund_commission_immutable() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.finance_v2_refund_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin raise exception 'finance_v2_refund_evidence_immutable' using errcode='23514';end $function$;
revoke all on function private.finance_v2_refund_immutable() from public,anon,authenticated,service_role;
CREATE TRIGGER commercial_test_dispute_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_dispute_events FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence();
CREATE TRIGGER commercial_test_terms_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_order_terms FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence();
CREATE TRIGGER commercial_test_settlement_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_settlements FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence();
CREATE TRIGGER commercial_upgrade_activation_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_upgrade_activations FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence();
CREATE TRIGGER commercial_upgrade_capture_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_upgrade_captures FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence();
CREATE TRIGGER commercial_upgrade_credit_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_upgrade_credit_consumptions FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence();
CREATE TRIGGER commercial_upgrade_provider_order_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_upgrade_provider_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence();
CREATE TRIGGER commercial_upgrade_settlement_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_upgrade_settlements FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence();
CREATE TRIGGER commercial_upgrade_verified_refunds_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_upgrade_verified_refunds FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence();
CREATE TRIGGER commercial_test_verified_refunds_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_verified_refunds FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence();
CREATE TRIGGER finance_v2_refund_access_immutable BEFORE DELETE OR UPDATE ON private.finance_v2_refund_access_adjustments FOR EACH ROW EXECUTE FUNCTION private.finance_v2_refund_commission_immutable();
CREATE TRIGGER finance_v2_refund_immutable BEFORE DELETE OR UPDATE ON private.finance_v2_refunds FOR EACH ROW EXECUTE FUNCTION private.finance_v2_refund_immutable();
\ir perfection-combined-financial-parents.sql
do $check$ declare o uuid:='84000000-0000-4000-8000-000000000001';u uuid:='10000000-0000-4000-8000-000000000002';p uuid:='20000000-0000-4000-8000-000000000001';v uuid:='30000000-0000-4000-8000-000000000001';begin
 insert into private.finance_v2_orders(id,account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps,currency,payment_mode,status) values(o,u,p,v,1,'tpl_skillbridge_education_v1','84000000-0000-4000-8000-000000000002',1,gen_random_uuid(),'Synthetic plan',90,90000,90000,'regular',0,'INR','test','fulfilled');
 begin update private.finance_v2_orders set payment_mode='live' where id=o;raise exception 'Live mode constraint missing';exception when check_violation then null;end;
 begin update private.finance_v2_orders set amount_minor=0 where id=o;raise exception 'Amount constraint missing';exception when check_violation then null;end;
 begin insert into private.finance_v2_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256) values('rfnd_fixture_orphan',gen_random_uuid(),'pay_fixture_capture',100,'INR',now(),repeat('a',64));raise exception 'Refund order FK missing';exception when foreign_key_violation then null;end;
 insert into private.finance_v2_provider_orders(order_id,receipt,status,provider_order_id) values(o,'fv2_'||repeat('a',32),'captured','order_fixture_capture');
 insert into private.finance_v2_captures(order_id,provider_order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256) values(o,'order_fixture_capture','pay_fixture_capture',90000,'INR',now(),repeat('b',64));
 insert into private.finance_v2_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256) values('rfnd_fixture_valid',o,'pay_fixture_capture',100,'INR',now(),repeat('a',64));
 begin insert into private.finance_v2_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256) values('rfnd_fixture_valid',o,'pay_fixture_capture',100,'INR',now(),repeat('a',64));raise exception 'Duplicate refund ID accepted';exception when unique_violation then null;end;
 begin update private.finance_v2_refunds set amount_minor=200 where refund_id='rfnd_fixture_valid';raise exception 'Refund evidence rewritten';exception when check_violation then if sqlerrm<>'finance_v2_refund_evidence_immutable' then raise;end if;end;
 begin delete from private.finance_v2_refunds where refund_id='rfnd_fixture_valid';raise exception 'Refund evidence deleted';exception when check_violation then if sqlerrm<>'finance_v2_refund_evidence_immutable' then raise;end if;end;
 if (select amount_minor from private.finance_v2_refunds where refund_id='rfnd_fixture_valid') is distinct from 100 then raise exception 'Evidence changed';end if;
end $check$;
\ir perfection-combined-financial-write-guards.sql
rollback to savepoint financial_constraints;
\echo SCOPED_FINANCIAL_CONSTRAINT_AND_IMMUTABILITY_REPLAY_PASSED
