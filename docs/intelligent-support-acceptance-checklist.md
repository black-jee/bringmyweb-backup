# Combined authenticated acceptance — not executed
Record exact combined SHA, CI run, Preview URL, environment proof, test identity aliases, Android/desktop screenshots and pass/fail evidence. Use Testing001 synthetic accounts only. No Production, live payments, real personal data, or Gemini. Stop on any security/financial failure. Tests below are pending, not inferred from isolated CI.

| ID | Acceptance requirement |
|---|---|
| A01 | Exact approved concurrent snapshots; inspect diff, no overwritten work, deployment exclusions, focused combined build/regression passes. |
| A02 | Preview uses only Testing001; new gates off initially, old support works; direct RPC unauthorized calls fail. |
| A03 | Signed-out access denied; customer A/B cannot see each other's tickets, replies, sites or confirmation data. Owner AAL1 denied; verified active AAL2 required. |
| A04 | Existing feedback, reviews, report, support and template-request notifications preserve correct queue semantics; refund notifications independent. Loading/error is not zero. |
| A05 | Ask known questions in all three languages; verify 16 article bodies and sources against actual current screens, unknown/unsafe fallback and template-aware routing. No external provider request. |
| A06 | Open Help from Billing, My Sites and selected website. Verify focus, accessible labels, mobile and desktop, draft/selection preservation and intuitive return path. |
| A07 | New ticket retry retains request key; double click creates one ticket. Existing ticket history, status and internal notes remain intact. |
| A08 | Customer/owner replies visible only to authorized parties, older pagination and retry correct; internal notes not leaked; legacy refund-linked tickets excluded. |
| A09 | Reopen and send only once, audit correct, closed/resolved confirmation tied to exact cycle, no stale request state. |
| A10 | Optional question sharing defaults off; opt-out has no event; opt-in records only topic/revision/event and account relation, distinct account count correct; unknown questions not marked solved; failure non-blocking. |
| A11 | Owner priority oldest-first, counts and dates accurate, empty/loading/error differentiated, approval exact revision and source review, no auto-publishing. |
| A12 | Test payment pending/captured/closed recovery, original-order verification, cancellation, site isolation, renewal/republish and refund release gate; support cannot mutate payment or entitlement. |
| A13 | BioStudio WhatsApp-only and SkillBridge supported-form enquiry guidance; template-specific actions remain correct; no gallery before auth. |
| A14 | Test retention boundary/permissions, deletion lock/cascade and quotas with isolated synthetic data; daily job approved and monitored before analytics activation. |
| A15 | Gate rollback rehearsal: new requests fail closed, old support/refunds work, no customer data lost. |
| A16 | Verify actual authenticated mobile and desktop screens, keyboard navigation and contrast, stale request/account switch, offline/retry and loading failures. |
| A17 | Owner reviews combined acceptance and explicitly approves next release gate; no automatic Production or Gemini activation. |
