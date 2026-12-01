# Production billing entitlement records — 2026-12-01

Status: forward-only Production baseline candidate. Module 009 is not a timestamped Supabase migration and has not been applied to Testing001 or Production.

## What module 009 establishes

`supabase/production-baseline/009_billing_entitlement_records.sql` creates the per-project billing evidence table after Site Studio core:

- Billing states: trialing, authorization_required, active, grace, paused, cancelled, completed, legacy_review.
- Original first-publication and 24-hour trial timestamps.
- INR plan values: ₹300, ₹700 and ₹1,200 in minor units (30,000 / 70,000 / 120,000).
- Plan identity and provider reference columns retained for compatibility with the reconstructed one-time order model.
- Billing period, grace and cancellation timestamps.
- Composite project/owner foreign key, plus partial unique indexes for Razorpay order/payment references.
- RLS enabled and forced; authenticated owners may SELECT only their own row while their account is active.
- No browser INSERT/UPDATE/DELETE grants, no anonymous access, no service-role direct table grant.

## Deliberately not enabled

This module is storage for reviewed entitlement evidence, not a checkout or payment implementation. It does not:

- create or claim a free trial;
- attach a publication trigger;
- accept a payment callback or create a Razorpay order;
- turn on public billing enforcement;
- turn on private asset delivery;
- schedule expiry workers;
- set any release flag to true.

Tax treatment defaults to `unconfirmed`; customer-facing checkout must remain disabled until tax treatment is reviewed.

## Reconciliation decisions still required

The historical schema evolved from the monthly subscription model to one-time INR plans. The final table shape retains old subscription reference columns for historical compatibility, but the clean Production baseline must not enable subscription checkout or treat a subscription reference as proof of payment.

The trial-claim migration uses `ON DELETE RESTRICT` for its account claim. That conflicts with a clean account-deletion lifecycle unless the deletion manifest explicitly handles the claim row before Auth deletion. Do not install the historical claim table/function until this dependency is resolved and tested.

The historical first-publication trigger is not included. A future module must implement the reviewed one-selected-site 24-hour trial claim, preserve a verified paid entitlement created before publication, and reject legacy/malformed billing states. It must not reset the first-publication timestamp or create a second trial.

## Verification

The Production PGlite contract now loads module 009 and checks:

- billing row can be read only by its owner;
- anon cannot read;
- authenticated cannot insert, update or delete;
- project/owner composite FK rejects owner mismatch;
- malformed trial window is rejected;
- plan amount and billing period constraints remain enforced.

The latest contract workflow must pass on the current branch head before this module is treated as validated. PGlite is not a substitute for a PostgreSQL 17 catalog replay.

## Next modules

1. Reconcile account deletion against billing records, payment ledgers and any trial claim.
2. Add a publication/trial lifecycle module with no active rollout flags.
3. Add the singleton release settings row, defaulting every gate to false.
4. Implement the private-bucket-specific asset delivery gate and the Edge Function's entitlement predicate against the clean schema.
5. Add real local Supabase Storage/Edge Function integration tests.
6. Only then consider an explicit release-readiness review. Production remains untouched.
