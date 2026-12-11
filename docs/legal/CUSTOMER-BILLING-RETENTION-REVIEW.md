# Customer billing and discovery data — retention and release review

Status: review draft only, not an effective privacy policy, invoice authorization, or deletion schedule.

## Verified storage model
| Data | Purpose | Access | Account deletion |
| --- | --- | --- | --- |
| Auth identity and verified email | Authentication and account security | Existing Auth controls | Existing Auth deletion workflow |
| Existing display name / private customer name | Editable account identity | Own-account RPC | Auth-linked record removed |
| Saved Indian billing profile | Reuse name, state and country for future purchases | Own-account RPC | Auth cascade |
| Discovery response or skip | Optional aggregate customer research | Own-account RPC; aggregate MFA owner report | Auth cascade; live aggregate may change |
| Original purchase billing snapshot | Evidence of billing details confirmed at reservation | Own-order RPC; no direct customer or service-role table ACL | Independently retained pending approved disposition |
| Canonical order, capture and refund evidence | Reconciliation, disputes and financial records | Existing controlled APIs | Independently retained |
| Downloaded Test Mode document | Printable payment or refund evidence | Own-order read-only RPC; local download | Customer controls previously downloaded copy |

No new tracking cookies, mandatory signup survey, PAN/Aadhaar collection, tax invoice, tax calculation or outbound receipt email. Test Mode documents are not commercial tax invoices or credit notes. No raw billing details in aggregate marketing reports.

## Verified Testing001 rehearsal
Synthetic accounts and synthetic financial evidence were created only inside a transaction and rolled back. The existing payment-resolution guard blocked deletion of an open order. The deletion barrier denied reads before Auth deletion. Successful Auth deletion removed the reusable name, saved billing profile and feedback, while retaining the exact purchase-time snapshot, capture and order. Another active account could not access the deleted customer's document. Readback: 6 existing orders, 4 captures, 0 refunds, no synthetic accounts, no new persistent identity rows or snapshots.

## Required decisions before mandatory billing / Live launch
1. Confirm legal operator, address, verified privacy/support contact and applicable business/tax obligations with qualified advisers. Confirm the purpose and lawful basis for each data category and an approved retention schedule, including legal holds.
2. Separate paid/refunded financial records from abandoned or cancelled unpaid reservations. A billing snapshot is currently immutable even on an unpaid order. Do not enable mandatory snapshot collection until the approved policy and controlled disposal path for unnecessary unpaid snapshots are established. Do not invent a retention period or permit arbitrary mutation.
3. Establish a verified support path for former customers to request retained documents, correction by a linked amendment where applicable, and applicable deletion or retention review without restoring access to a deleted account. Do not send financial documents to an unverified address. Existing account deletion and refund resolution gates must remain intact.
4. Keep commercial tax documents disabled until approved supplier identity, GST status, tax classification, pricing/tax treatment, invoice numbering, refund/credit-note process and retention are validated. Test Mode documents are not evidence of real charges.
5. Review privacy notice against actual Auth, payment, hosting, storage and email flows. Approve effective policy separately; current preview draft is not active. Review access controls, logs, storage jurisdiction, backup and recovery. Do not put personal records into GitHub.
6. No bulk deletion, automatic disposal, indefinite blanket retention claim or owner export of unrestricted personal data. Build approved narrowly scoped disposal and review procedure before enabling collection. Keep existing customer history and payment evidence intact.

## Release state
The required billing snapshot flag remains false. Financial document UI has passed synthetic CI, but authenticated customer acceptance and privacy/tax approval are not established. Production and the active preview deployment were not changed by this review.

## Additional release guard and read-only retention classification
Installed in Testing001 (20261211224706). The billing-aware reservation RPC rejects new reservations when the required flag is false; exact replay of already snapshotted orders remains available. The existing account lock is shared with profile writes. MFA owner aggregate counts distinguish no snapshot, review/legal evidence, financial evidence, provider evidence, cancelled before provider start (review candidate only), and open/unclassified. No deletion path, retention duration, or disposal authorization was added. All snapshots remain immutable. Any project with a registered legal case or restriction is conservatively protected regardless of status. This is not a legal hold adjudication. Eleven rollback checks passed; current persisted counts remain 6 orders, 4 captures, 0 refunds, 0 snapshots. Former-customer support still requires an approved verified process.

## Actual database-role checks and former-customer procedure
13 additional rollback checks ran under the real authenticated and anon SQL roles, rather than only the elevated migration role. Own-account reads/writes and own captured receipt succeeded, direct table reads and cross-account/owner-only/anonymous calls failed. Synthetic identities rolled back. See `supabase/proposals/customer-billing-real-role-acceptance.sql`.

The existing authenticated support tickets cascade with Auth deletion. They are not a durable former-customer request channel. A pre-deletion receipt-download shortcut and optional existing Help & Feedback route are added to the Preview profile screen without making downloads mandatory. For former customers, use the separately reviewed manual process below; no public lookup or outbound email is active.
