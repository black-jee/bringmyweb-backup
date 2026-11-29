# Site Studio scheduled maintenance caller snapshot — 29 Nov 2026

Read-only inspection of Testing001 `cron.job` and `cron.job_run_details`. No cron schedule or job was changed or manually invoked.

## Active Site Studio-related pg_cron jobs

| Job ID | Name | Schedule | Command |
|---:|---|---|---|
| 1 | `dimw-expire-site-billing-grace-periods` | Every 5 minutes | `public.expire_site_billing_grace_periods()` |
| 2 | `site-entitlement-notifications` | Every minute | `public.enqueue_site_entitlement_notifications()` |
| 3 | `site-entitlement-expiry` | Every minute | `public.expire_site_publication_entitlements()` |

All three were active at inspection time.

## Recent execution snapshot

The latest 18 returned records for job IDs 1–3 (covering the most recent minute-level executions at approximately 17:01–17:09 UTC on 29 Nov 2026) were marked `succeeded`. The grace-expiry job's observed run returned `0 rows`; notification and publication-expiry jobs returned `1 row` as the command result. These messages are pg_cron result metadata, not proof of business-row changes or complete end-to-end correctness.

No failure was present in this small recent sample. This is not a full historical reliability assessment.

## Readiness-barrier classification

- Keep expiry/grace-expiry execution available as a narrow safety/entitlement enforcement path while normal Site Studio writes are blocked, subject to confirming its schema dependencies and concurrency behavior.
- Notification enqueueing is ancillary; it can be paused during schema-not-ready if its required tables/functions are not part of the verified contract. No schedule was changed.
- Do not disable any job as part of readiness implementation without separate review and explicit approval.
- Asset-budget pruning has a service-role RPC in the catalog, but no matching Site Studio cron job was found in this query. Its caller remains to be identified.

## Non-actions

No cron function was executed manually. No data, job, schedule, database setting, payment state, or deployment was changed.
