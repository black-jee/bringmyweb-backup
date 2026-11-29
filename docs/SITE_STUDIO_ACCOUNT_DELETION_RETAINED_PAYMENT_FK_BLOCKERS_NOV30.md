# Site Studio account-deletion FK and retained-payment blocker — Nov 30

Target: Testing001 Supabase project `vctyqqzedytovfsayqae`.
Source: live PostgreSQL catalog and aggregate row counts, read-only.
No account deletion was attempted. No rows, policies, constraints, functions, or deployments were changed.

## 1. Confirmed live foreign-key blockers

The live catalog confirms these `ON DELETE RESTRICT` references:

| Referencing table | Referenced row | FK behavior | Consequence |
|---|---|---|---|
| `private.site_account_trial_claims.owner_user_id` | `auth.users.id` | RESTRICT | The account cannot be removed while its one-time trial claim remains |
| `private.site_account_trial_claims.claimed_project_id` | `public.site_projects.id` | RESTRICT | The claimed project cannot be deleted while the claim remains |
| `private.site_publishing_orders.owner_user_id` | `auth.users.id` | RESTRICT | Account deletion is blocked while publishing-order evidence remains |
| `private.site_publishing_orders.project_id` | `public.site_projects.id` | RESTRICT | Project deletion is blocked while a publishing order remains |
| `private.site_test_payment_orders.owner_user_id` | `auth.users.id` | RESTRICT | Account deletion is blocked while Test-payment order evidence remains |
| `private.site_test_payment_orders.project_id` | `public.site_projects.id` | RESTRICT | Project deletion is blocked while Test-payment orders remain |
| `private.site_test_payment_lane_settings.fixture_owner_user_id` | `auth.users.id` | RESTRICT | The configured Test fixture owner cannot be removed until the fixture pointer is cleared |
| `private.site_test_payment_lane_settings.fixture_project_id` | `public.site_projects.id` | RESTRICT | The configured Test fixture project cannot be removed until the fixture pointer is cleared |
| `private.site_test_payment_webhook_events.order_id` | `private.site_test_payment_orders.id` | RESTRICT | Payment order evidence cannot be removed while webhook evidence references it |

The important point is that the account-deletion Edge Function's current relational preparation removes organiser data and collects Site Studio Storage paths, but it does not archive or detach Site Studio trial/payment rows before Auth deletion. Its later Auth deletion can therefore fail on these references. Since the Edge Function reports failure and preserves the deletion job, cleanup can remain pending rather than silently discarding evidence.

## 2. Live aggregate data observed during this audit

Counts are a point-in-time snapshot and may change:

| Table | Rows | Additional state |
|---|---:|---|
| `private.site_account_trial_claims` | 1 | Referenced owner Auth identity exists |
| `private.site_billing_agreements` | 0 | No rows currently block deletion |
| `private.site_publishing_orders` | 0 | No rows currently block deletion |
| `private.site_test_payment_orders` | 6 | 4 `created/pending`, 2 `paid/verified`; all six owner Auth identities exist |
| `private.site_test_payment_lane_settings` | 1 | Fixture owner Auth identity exists |
| `private.site_test_payment_webhook_events` | 0 | No Test order webhook-event rows currently exist |

There are two verified-paid Test payment rows. Even though this is the Test lane, those rows are retained evidence and must not be casually deleted or cascaded. Do not interpret Test-lane status as proof that a real provider transfer occurred; provider account reconciliation remains separate.

## 3. Related FK behavior

Most ordinary Site Studio user-content tables cascade from Auth or project deletion, including drafts, versions, publications, privacy config versions, enquiries, form submissions, customer reviews, and entitlement notifications. Support tickets may set the project reference to NULL. Billing accounts cascade from Auth/project. These are not substitutes for an explicit retention design for the RESTRICT financial/trial records.

The current `site_projects.owner_user_id` is NOT NULL and references Auth with ON DELETE CASCADE. Project identifiers are also referenced by the RESTRICT trial/payment records. The project row therefore cannot simply be deleted while preserving those rows as-is.

## 4. Deletion repair requirements (design only; not yet approved/applied)

Do not switch RESTRICT to CASCADE. Do not delete the six payment orders or the one trial claim to make account deletion pass.

Before changing account deletion, define a durable, private retained-record model:
1. Preserve the immutable payment evidence needed for audit, dispute handling, reconciliation and refund/support investigations.
2. Preserve the one-time trial claim invariant so deletion/re-registration cannot grant a second trial.
3. Remove direct access to retained records from the deleted owner; no old JWT or service route may regain workspace access.
4. Minimize personal data retained. Separate Auth identity deletion from the retained audit subject identity, and document whether a random pseudonymous subject key is sufficient for the actual accounting/contract retention purpose.
5. Preserve provider order/payment references, amount, currency, timestamps, status, verification state, webhook evidence and relevant idempotency identifiers when required.
6. Preserve project-level evidence only to the minimum extent required; published content and Storage objects should be removed from public delivery and cleaned through the persisted deletion manifest.
7. Ensure the Test fixture configuration does not pin a deleted user/project. The fixture columns are nullable, so an explicit privileged fixture-detach operation may be possible, but must be serialized and audited.
8. Design retention expiry and authorized access controls. A tombstone must not become a way to browse deleted user content.
9. Make the operation idempotent and transactional for relational records; keep Storage deletion retryable outside the database transaction.

Potential architecture to evaluate in disposable PostgreSQL:
- Introduce a private deletion-subject/tombstone record with a random stable identifier and minimal retention metadata.
- Add immutable retained-payment/trial evidence keyed to that subject, with no FK back to `auth.users` or the live Site Studio project row.
- Copy and verify the required evidence in one transaction, then remove or redact live owner/project references in a controlled order.
- Keep paid and pending order semantics distinguishable; do not represent a pending provider request as paid, and do not discard an unresolved provider payment.
- Retain a one-time-trial claim against the tombstone subject so a recreated account cannot claim a second trial if policy requires account continuity.
- Keep a separate internal mapping only if legally/operationally necessary, with strict access, retention and deletion policy. This mapping itself remains personal data.

This is a candidate architecture, not an implementation decision. Exact retention periods and required personal-data fields need a documented product/legal decision; do not invent those requirements.

## 5. Storage caller inspection

The account-deletion branch source uses service-role Storage removal based on the persisted manifests. Targeted source inspection of `SiteStudioWorkspace.jsx` found upload and signed/public URL creation, but no Storage `.remove()` call in that upload path. The inspected editor and URL helper files likewise showed asset upload/URL behavior, not browser deletion.

The GitHub code-search index returned no results for Storage removal searches, so it is not evidence of a complete repository scan. Do not remove authenticated Storage DELETE policies based on this limited inspection. Continue a complete local/source inventory and test all asset lifecycle flows first.

## 6. Locking and race requirements

The deletion preparation path and Site asset-manifest preparation both take a per-user advisory transaction lock. That does not by itself serialize payment finalizers, which lock order rows and then project/billing rows. The global lock order remains unproven.

Required disposable-DB two-session tests:
- deletion preparation vs order creation;
- deletion preparation vs checkout verification/finalization for a captured payment;
- deletion preparation vs webhook event processing and duplicate delivery;
- deletion preparation vs trial claim;
- deletion preparation vs first publication trigger and billing-trial creation;
- deletion preparation vs asset upload and failed signed-URL compensation;
- deletion retry after partial public/private Storage removal and after Auth deletion;
- fixture owner/project detachment vs concurrent Test-lane order creation.

Use deterministic barriers and assert no deadlocks, no lost payment evidence, no entitlement activation for a deleted owner, no new uploads after the deletion barrier, and no accidental re-trial after recreation.

## 7. Gate / release consequence

Account deletion is a core safety function and must remain available while Site Studio schema readiness is false. It must not depend on successful Site Studio publication readiness. Conversely, readiness work must not make deletion bypass retained-payment evidence.

Until the retention design and tests are complete:
- do not apply a deletion-FK migration;
- do not deploy a revised delete-account Edge Function;
- do not remove Storage DELETE policies;
- do not change Test lane fixture settings;
- do not attempt deletion against a live user;
- do not activate Production Site Studio readiness.

No live changes or deployments were performed during this audit.
