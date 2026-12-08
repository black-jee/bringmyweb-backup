# Copyright operations — first-launch release gate
Date: 2026-12-09. Prepared, not installed or released.

## Verified project findings
- Testing001: private.platform_problem_reports, private.platform_problem_report_events and private.platform_problem_report_rate_limits exist, with private owner review functions and public wrappers. Production: no matching report tables or review functions found. Presence alone does not establish working or suitably scoped copyright intake.
- Both environments expose owner-facing unpublish_site. Customer unpublish is not equivalent to an operator-enforced restriction: users must not be able to bypass a legal hold by republishing, activating a trial, completing an already-paid order, renewal, reconciliation or direct API calls.
- SiteStudioWorkspace routes editor Publish to publish-plans; actual trial/publication and captured payment fulfillment occur server-side. A UI checkbox alone cannot establish enforcement or acceptance.
- Existing public asset links, cached responses, public form submissions and R2 delivery also require verification under a restriction. Do not reuse the customer enquiry inbox for rights-holder complaints.

## Minimal launch design
Use an owner-monitored dedicated email and restricted case register first; no automated scanning or new customer-facing moderation dashboard. Publish a platform copyright policy and reporting link accessible without sign-in, including from published websites or a clear platform attribution/reporting link. Do not expose internal records to complainants or site owners. Confirm an actual monitored mailbox before advertising it.

Case register fields: case ID, received UTC timestamp, statutory procedure and applicable deadline, claimant contact and authority, work and URL, evidence location, affected project/version/asset, review status, action and reasons, actor/time, notification history, appeal and decision, retention/legal hold. Minimize personal data; restrict access and avoid putting evidence in public repositories.

Workflow: acknowledge; identify procedure and deadline; review ownership/location/evidence; act proportionately and promptly as required; preserve required evidence; notify where permitted; record decision; handle response/appeal; restore only when legally permitted and safe. Escalate court/government notices promptly. No automatic removal solely because of a count of allegations. Record substantiated repeat infringement decisions. Keep billing evidence independent; reconcile any captured payment even if public access is blocked. Never silently charge for an unavailable site.

## Versioned publishing declaration
Proposed customer-facing text: "I confirm that I own or have permission to use the content on this website, or that my use is otherwise lawful. I agree to the Terms of Service and Copyright & Takedown Policy."
Use an initially unchecked control with actual effective policy links. Record authenticated actor, version(s), timestamp and applicable project/document scope server-side. Keep acceptance separate from marketing consent. Determine whether materially revised policy requires renewed acceptance. Require a verified acceptance where applicable before trial activation, checkout and publish; never discard captured-payment evidence or prevent reconciliation for missing acceptance. Do not deploy a cosmetic checkbox as a compliance claim.

## Technical restriction acceptance
Before activation, prove with a disposable Testing001 site that the operator authorization is active-account + appropriate MFA, customer cannot clear the restriction, unrelated sites remain accessible, public HTML/forms/assets are blocked or scoped as required, old URLs/cache invalidation are handled, saved drafts and billing history are retained, appeal restoration respects current entitlement, and audit evidence is retained under applicable law. Test races with checkout, payment completion, renewal and republish. Prefer the narrowest effective restriction; whole-site restriction only where justified. No destructive customer data operations.

## Legal verification baseline
- Copyright Act 1957 s.52(1)(c), Copyright Rules 2013 r.75: scope is transient/incidental storage for electronic links/access/integration; do not assume the procedure automatically applies to all hosted website content. If applicable, r.75 specifies complaint requirements and timing; obtain legal review before choosing deadlines. https://copyright.gov.in/Copyright_Rules_2013/chapter_xiv.html
- IT Act and current IT Rules: verify applicability as an intermediary and current amendments/corrigenda. February 2026 MeitY guidance describes shortened grievance resolution timelines (7 days generally, 36 hours for certain removal requests), with other urgent procedures and acknowledgment obligations. Do not use outdated 15-day/72-hour defaults; check the operative text and later amendments. https://www.meity.gov.in/documents/act-and-policies/information-technology-intermediary-guidelines-and-digital-media-ethics-code-rules-2021-it-rules-2021-IjM5QjMtQWa
- US DMCA s.512: legal review whether relevant; if seeking applicable safe harbor, evaluate agent registration, notice/counter-notice, repeat-infringer policy and other conditions. https://www.copyright.gov/512/
- Pexels licence permits template use subject to restrictions; no implied endorsement, no unaltered stock redistribution, no use as trademark, and consider third-party rights. Keep photo source and credit records; review image links and terms before release. https://www.pexels.com/legal-pages/license

## Release blockers
Confirm legal operator identity, address, monitored complaint email, grievance officer where applicable, notice deadlines/appeal route, terms/privacy/refund policies, lawful retention, actual enforcement and owner coverage. Obtain qualified Indian legal review. No claim of DMCA registration or legal compliance. No schema change, public intake activation, deployment or policy effectiveness authorized by this draft.
