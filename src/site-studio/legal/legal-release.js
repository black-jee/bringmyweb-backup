// Public drafts are visible only at the existing Preview/Testing001 root.
export function canShowLegalDraft(deploymentAccess, search = "") {
  return deploymentAccess?.allowed === true
    && ["preview", "development"].includes(deploymentAccess.status)
    && new URLSearchParams(search).get("legal-preview") === "1";
}

// Pure readiness evaluation: a missing or unverified fact is a blocker.
// This is an operator review checklist, NOT a payment/publishing authorization.
export const LEGAL_REQUIRED_CHECKS = Object.freeze([
  "operatorIdentityVerified", "operatorAddressVerified", "complaintMailboxVerified",
  "grievanceRequirementsReviewed", "legalReviewApproved", "effectivePoliciesApproved",
  "privacyDataFlowsVerified", "refundRulesVerified", "complaintIntakeTested",
  "policyAcceptanceServerTested", "restrictionAndRestorationTested",
  "securityIncidentProcedureTested", "retentionAndLegalHoldReviewed"
]);
export function evaluateLegalReadiness(evidence = {}) {
  const missing = LEGAL_REQUIRED_CHECKS.filter(key => evidence?.[key] !== true);
  return { ready: missing.length === 0, missing };
}
