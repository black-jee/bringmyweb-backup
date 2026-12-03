# Site Studio trigger and payment finalizer call-chain findings — Nov 30

Target: Testing001 (`vctyqqzedytovfsayqae`). Read-only function-definition inspection. No SQL writes or deployments.

## 1. Confirmed missing readiness barriers in live trigger bodies

### Submission entitlement trigger

`private.enforce_site_submission_entitlement()` currently checks:
- project exists and has published status;
- a published publication row exists;
- `public.site_project_has_public_entitlement(project.id)`.

It does **not** check Site Studio schema installation/readiness. It runs BEFORE INSERT on both `public.site_enquiries` and `public.site_form_submissions`.

### Review entitlement trigger

`private.enforce_site_review_entitlement()` applies the equivalent published-project/public-entitlement check and does not check schema readiness. It runs BEFORE INSERT on `private.site_customer_reviews`.

**Consequence:** readiness must be added to these DB-level guards (or to an equally authoritative helper they call), while preserving the public site's entitlement semantics. Public visitor submissions/reviews are not owner workspace writes, so do not reuse an owner-only auth.uid() predicate. The barrier should prevent writes only when the schema is not installed/verified, not when an owner's account is suspended if public publication is still valid.

### First-publication billing trigger

`private.create_site_billing_trial_on_first_publication()` has detailed ownership, trial claim, paid-entitlement and race checks. It does not check the Site Studio installation readiness record. It is AFTER INSERT/UPDATE on `public.site_publications`.

It calls `private.claim_site_account_trial(new.project_id)` only when no acceptable existing billing row is present. That helper checks `private.site_preview_publishing_release_ready()`, owner identity via `auth.uid()`, and account-write eligibility, but this is not a complete schema installation check. More importantly, the trigger can return early for an already-active paid entitlement without invoking the trial claim helper.

**Consequence:** add a fail-closed schema-installation guard at the trigger boundary or ensure every publication writer has an unbypassable database guard. Do not assume the trial helper protects all trigger branches. Preserve the paid-before-first-publication path and all existing lock/race validations.

### Version privacy trigger chain

`private.enforce_site_form_privacy_publish_gate()` validates universal-form config before version insert. `private.snapshot_site_form_privacy()` snapshots the approved privacy config after insert. Neither function checks schema readiness. They must remain atomic and must not be bypassed by alternate version writers.

## 2. Active-account semantics

`private.is_active_account()` returns false when:
- auth.uid() is null;
- the auth user is currently banned;
- app metadata marks the account suspended;
- an account-deletion job exists for the user.

`private.is_active_account_for_write()` takes a transaction-scoped advisory lock keyed by auth.uid(), then calls the active-account helper. This is a useful serialization barrier for owner writes/account deletion. It is not a schema-installation readiness check and must not be confused with one.

Public visitor submission and review flows are intentionally not owner-authenticated. Their readiness barrier must therefore be independent from this owner account guard.

## 3. Payment function call-chain findings

### Publishing order creation

`public.create_site_publishing_order(uuid,text,uuid)`:
- requires auth.uid() and active-account-for-write;
- locks the owned project;
- enforces idempotency using owner/project/client_request_id;
- blocks conflicting in-progress orders and legacy billing;
- inserts a pending order.

It does **not** check a Site Studio schema installation readiness record. New order creation should be blocked until the correct Production/Testing schema is installed and verified.

### Test payment order creation

`public.create_site_test_payment_order(uuid,text,uuid)`:
- checks preview publishing release readiness and active-account-for-write;
- requires Test payment lane enabled;
- locks the owned project and billing row;
- checks registered draft/package release, renewal eligibility, and idempotent order intent.

It does not check the proposed schema installation readiness record. Preserve preview release readiness as a separate product-release gate.

### Publishing payment finalizer

`public.complete_site_publishing_order(text,text,integer,text)`:
- locks the order row FOR UPDATE;
- verifies order/payment/amount/currency references;
- accepts exact replay of an already-paid order;
- changes a created order to paid;
- updates/inserts the billing account entitlement and extends an existing period from the maximum of current billing end, trial end and now;
- performs all these writes in one transaction.

It does **not** check schema readiness, owner active-account status, or an independent fulfillment state. The webhook wrapper records/locks the webhook event and invokes this finalizer in the same transaction, so payment event acknowledgement and entitlement activation currently share one transaction boundary.

**Critical consequence:** a readiness check inserted naively into this finalizer would reject a genuine captured payment and roll back its webhook acknowledgement. Conversely, leaving it unchanged can activate publication entitlement while Production Site Studio setup is pending. The correct design must persist verified provider payment evidence durably, acknowledge the webhook only after that evidence is safely recorded, and keep fulfillment/entitlement activation paused until readiness is true. That requires a deliberate new payment-evidence/fulfillment model and reconciliation worker/RPC, not a simple IF statement.

### Test payment finalizer

`public.complete_site_test_payment_order(text,text,integer,text)`:
- locks the Test payment order;
- validates amount/currency/payment ID and verified-paid replay;
- checks preview publishing release readiness and Test lane enabled;
- locks the project and billing row;
- writes billing entitlement;
- creates a version/publication for an unpublished site;
- marks the order paid/verified in the same transaction.

It also does not check the proposed schema installation readiness record. Unlike production webhook payment, Test Mode may be gated more strictly because it is explicitly a preview/test capability; however, preserve the separate captured-payment evidence and idempotent recovery requirements if the provider has already captured funds.

## 4. Required design boundary

Separate three decisions:
1. **Payment evidence:** provider says captured/paid; validate signature/API evidence and durably record immutable IDs, amount, currency, timestamps, and payload hash.
2. **Fulfillment eligibility:** schema installation verified, correct release lane ready, account/project still eligible, no legacy conflict, and no deletion/suspension barrier where owner mutation is required.
3. **Entitlement fulfillment:** idempotently apply billing/publication exactly once from the immutable evidence; retries must not reset paid_at or extend the period twice.

Webhook ingestion must not lose a captured payment because fulfillment is temporarily unavailable. But it also must not expose public publication or paid entitlement before the appropriate release gate is satisfied.

## 5. Lock-order and concurrency test requirements

Current observed lock ordering includes:
- Order finalizers: order row FOR UPDATE, then billing account row via INSERT/ON CONFLICT or SELECT FOR UPDATE paths.
- Publishing order creation: project row FOR UPDATE, then idempotency/in-progress order rows.
- Trial claim: owner claim row FOR UPDATE, active-account advisory lock for new claims, then owner-key unique insert and re-read.
- First-publication trigger: billing row FOR UPDATE, then trial claim helper/claim row, then billing insert/conflict and final billing row FOR UPDATE.

Potential cross-flow lock inversion must be tested rather than inferred from one function. Build two-session tests for:
- first publication versus payment finalization;
- payment finalization versus account deletion;
- duplicate provider webhooks;
- same order delivered with conflicting payment IDs or payload hashes;
- concurrent renewal orders for one project;
- readiness changing during webhook evidence ingestion and fulfillment;
- provider captured response arriving after account deletion begins.

No lock-order changes should be made until all payment and account-deletion function definitions are mapped.

## 6. Scope and safety

No trigger definitions were replaced. No RPC was changed. No payment, billing, entitlement, publication, Storage, auth, environment, or migration state was modified. This is a read-only audit finding, not proof that the proposed design has passed tests.
