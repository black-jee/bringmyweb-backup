# Affiliate financial release boundary

The financial package is a closed candidate, not a deployment authorization.

- Fresh candidate: `python scripts/assemble-affiliate-financial-package.py`.
- Existing enrollment-only candidate: add `--transition-enrollment` only to a verified Live-shaped disposable database or explicitly approved target. Never convert Testing001 or move its referral records into Production.
- Each package runs in a single transaction, requires PostgreSQL 17 and the Live publishing/upgrade/refund schema, rejects duplicate installation, and checks closed flags, RLS, and API privileges.
- No scheduled worker, provider authentication, trusted identity onboarding, or provider transfer execution is installed. Do not grant private routine access to application roles.
- Before real operations: verify complete Live refund/dispute coverage, authenticate provider event processing, verify beneficiary identity, ensure transfer evidence is independent, validate concurrent transactions and actual user sessions, then obtain explicit Production approval.
- Testing001 enrollment is intentionally unable to accrue money or create withdrawals. Use the disposable database fixture for financial simulations.
