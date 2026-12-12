# Phase 03 — Two-way support release candidate (not installed)
- New APIs are isolated from refund requests and legacy refund-linked tickets. Existing ticket creation, owner notes, financial APIs, and notification counters are unchanged.
- Both existing support switch and new threads_enabled database switch must be true. The UI also requires explicit Testing001 preview configuration and VITE_SITE_SUPPORT_THREADS_ENABLED=true. No default enablement.
- Replies use the existing account-scoped digest/request-key helper; database retries compare payload and return the original reply. New message rate: 20/customer/hour, 100/owner/hour. No automatic financial actions.
- Customer reopens a resolved or closed request explicitly by sending a reply; transition and audit event are atomic. Owner uses existing status control. Internal notes never enter the reply API.
- Account deletion cascades thread messages with the ticket. Account locks use the existing deletion lock namespace; owner writes to deleting accounts fail. No changes to financial retention.
- Owner activity shows up to 30 recently active threads; it is not a count or unread ledger. No external email, global bell changes, or AI. Customer refreshes the thread manually.
- Before activation: run full regression/build, browser QA, real PostgreSQL multi-session tests (deletion, reopen, idempotency, rate limits), review retention/notification operations, reconcile integrated branches and obtain explicit installation approval. No live customer data was read or changed.
