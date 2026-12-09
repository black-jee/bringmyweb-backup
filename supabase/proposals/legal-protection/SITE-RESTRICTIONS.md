# Website restriction module — review only
Private case-specific records hold case ID, project, reason, decision reference, operator and timestamps. Claimant documents and other evidence require a separate approved private register. No cascade on project deletion: review retention/anonymisation and legal hold before activation. Closing one case cannot clear another. Explicit MFA is checked because Testing001's existing helper does not itself inspect AAL, unlike Production.

Visibility candidates use live function fingerprints; both Testing001 entitlement paths (including the flag-off bypass) and Production's timestamped entitlement function are guarded. Underlying billing checks are preserved. Existing grants/owners must be verified before activation.

Not complete: audit every caller, asset proxy, legacy storage, caches, issued URLs, new checkout and upgrades, captured-payment reconciliation and expiry/notifications. Check lock ordering and multi-session races; Testing001 submission triggers are not serialized like Production. No public operator wrapper, notices, active cases or hosted changes. Disposable PostgreSQL tests and final legal approval are required before activation.
