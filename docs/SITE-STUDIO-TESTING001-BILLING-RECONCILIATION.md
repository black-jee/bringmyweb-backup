# Testing001 billing reconciliation — aggregate only

**Date:** 25 November 2026  
**Project:** Testing001 (`vctyqqzedytovfsayqae`)  
**Method:** SELECT-only queries against live schema. No row-level owner IDs, emails, project names, slugs, or other customer-identifying values are included here.  
**Status:** 25 Nov snapshot superseded by a 26 Nov read-only refresh below; business classification remains open.

## Historical project-to-billing matrix — 25 November 2026 (superseded)

| Billing state | Published pointer true | Not published | Total |
|---|---:|---:|---:|
| `legacy_review` | 19 | 3 | 22 |
| `trialing` | 3 | 0 | 3 |
| No billing row | 0 | 68 | 68 |
| **Total** | **22** | **71** | **93** |

The 68 projects without billing rows are all currently unpublished. This is useful for prioritizing review, but it does not establish that they are eligible for a new trial or have no historical commercial promise. Do not create trial rows for them automatically.

All 22 `legacy_review` records have the expected legacy timestamp shape (both trial timestamps NULL). All 3 `trialing` records have the expected timestamp shape (first publication populated and trial end exactly 24 hours later).

## Historical owner-level multiplicity — 25 November 2026 (superseded)

- 4 owners have more than one billing row.
- One owner has 3 trial rows.
- Maximum billing rows for one owner: 16.

This confirms that an account-wide trial cannot safely be derived by selecting an arbitrary per-project trial row. The 3 existing trial rows must be reconciled under an explicit grandfathering rule before a single owner-level entitlement is introduced.

## Historical referential integrity checks — 25 November 2026 (not re-run in this refresh)

- Billing rows without a matching project: 0.
- Billing owner differing from project owner: 0.
- Billing projects without a publication row: 0.

These checks found no aggregate referential anomalies in the current snapshot. They do not replace a future per-row exception review or prove that legacy commercial entitlements are known.

## Reproducible read-only queries

Project/billing/publication matrix:

```sql
select coalesce(b.billing_status, 'missing_billing') as billing_status,
       case when coalesce(pub.is_published, false)
            then 'published' else 'not_published' end as publication_state,
       count(*)::bigint as projects
from public.site_projects p
left join public.site_publications pub on pub.project_id = p.id
left join public.site_billing_accounts b on b.project_id = p.id
group by 1, 2
order by 1, 2;
```

Owner multiplicity (aggregate only):

```sql
select count(*) filter (where billing_rows > 1) as owners_with_multiple_rows,
       count(*) filter (where trial_rows > 1) as owners_with_multiple_trial_rows,
       max(billing_rows) as max_rows_per_owner,
       max(trial_rows) as max_trial_rows_per_owner
from (
  select owner_user_id,
         count(*) as billing_rows,
         count(*) filter (where billing_status = 'trialing') as trial_rows
  from public.site_billing_accounts
  group by owner_user_id
) s;
```

Timestamp shape:

```sql
select case
         when billing_status = 'legacy_review'
          and first_published_at is null
          and trial_ends_at is null then 'legacy_timestamp_shape_ok'
         when billing_status <> 'legacy_review'
          and first_published_at is not null
          and trial_ends_at = first_published_at + interval '24 hours'
           then 'trial_timestamp_shape_ok'
         else 'timestamp_shape_exception'
       end as timestamp_shape,
       count(*)::bigint as rows
from public.site_billing_accounts
group by 1
order by 1;
```

Referential integrity:

```sql
select count(*) filter (where p.id is null) as billing_without_project,
       count(*) filter (
         where p.id is not null and p.owner_user_id <> b.owner_user_id
       ) as owner_mismatch,
       count(*) filter (where p.id is not null and pub.project_id is null)
         as billing_project_without_publication
from public.site_billing_accounts b
left join public.site_projects p on p.id = b.project_id
left join public.site_publications pub on pub.project_id = b.project_id;
```

## Decisions still required

1. Grandfathering duration and access policy for 19 published `legacy_review` projects.
2. Treatment of 3 unpublished `legacy_review` projects.
3. Treatment of 3 existing trial rows belonging to one owner, including whether existing published sites retain their original trial deadlines.
4. Eligibility of 68 projects with no billing row; no automatic trial assignment.
5. Whether entitlement is account-wide across all sites or each paid plan applies only to the selected site. The user-facing product plan and schema must agree before enforcement.



## Latest read-only refresh — 26 November 2026

The previous snapshot above is historical. A new aggregate-only SELECT was run against Testing001 (`vctyqqzedytovfsayqae`) on 26 Nov 2026. No identifying values were selected.

| Billing state | Published | Not published | Total |
|---|---:|---:|---:|
| `legacy_review` | 19 | 3 | 22 |
| `trialing` | 9 | 0 | 9 |
| No billing row | 0 | 67 | 67 |
| **Total** | **28** | **70** | **98** |

Owner-level aggregate:
- Owners with multiple billing rows: 4.
- Owners with multiple trial rows: 1.
- Maximum billing rows for one owner: 22.
- Maximum trial rows for one owner: 9.

The billing table still has only the legacy/subscription-oriented columns; the proposed one-time fields `billing_plan_id`, `razorpay_order_id` and `razorpay_payment_id` are not present. The one-time order ledger migration has not been applied.

The `site-studio-assets` storage bucket remains public. Public entitlement enforcement must remain disabled until private asset delivery and all public read/write paths are secured.

**Interpretation:** the previous note of three existing trial rows is obsolete. The current snapshot has nine trial rows under one account. Do not bulk reset, transfer, expire, delete or convert any of these rows. Reconcile them alongside the 19 published legacy-review projects before designing the account-wide claim rollout.

**Safety:** SELECT-only aggregate queries and metadata inspection. No migration, row update, storage setting, RLS policy, payment setting or customer record was changed.

## Safety boundary

No data mutation, migration, RLS change, publication change, billing conversion, or payment action was performed. This report is an aggregate snapshot and may change as the preview project is used.
