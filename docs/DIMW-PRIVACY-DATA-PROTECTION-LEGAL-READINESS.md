# DIMW Privacy, Data Protection & Legal Readiness — Product Requirements

**Status:** Approved product direction / implementation specification; not a legal opinion  
**Date:** 24 November 2026  
**Scope:** Bring My Web platform, Universal Form Library, published websites, and Unified Responses Inbox  
**Release boundary:** Work branch and Preview/Testing001 only. No Production, `main`, production Supabase, or customer-data changes.

## 1. Product objective

Privacy must be a native platform capability, not a generic policy page pasted onto every website. Before a visitor submits personal information, the published site must clearly explain:

- who is collecting the information;
- which information categories/fields are collected;
- the specific purpose for each category;
- whether providing a field is required or optional and what happens if it is not provided;
- who receives or can access the information, including relevant service providers;
- how long it is retained or the criteria used to determine that period;
- how the visitor can withdraw consent, where consent is the processing basis;
- how the visitor can request access, correction, erasure, or raise a grievance;
- the responsible contact details.

The product must make truthful, configurable disclosures based on the actual form configuration and actual data flows. It must never invent a business identity, legal contact, processing purpose, retention period, recipient, certification, or compliance status.

## 2. Legal baseline and date control (India-first)

Primary legal baseline to be maintained by a designated reviewer:

1. Digital Personal Data Protection Act, 2023 (DPDP Act).
2. Digital Personal Data Protection Rules, 2025, G.S.R. 846(E), including corrigendum G.S.R. 892(E).
3. DPDP Act commencement notification G.S.R. 843(E).
4. Other laws that may apply to a particular customer/business or processing activity, including (where relevant) the Information Technology Act and rules, consumer/e-commerce rules, tax/accounting recordkeeping, sectoral rules, and contractual duties.

### Staggered commencement — do not describe the whole framework as already fully in force

The Gazette notifications were published on 13 November 2025. Under G.S.R. 843(E), selected institutional/interpretive provisions commenced on publication; DPDP Act section 6(9) and section 27(1)(d) commenced one year later (13 November 2026); the main operational provisions listed in clause (c) are scheduled eighteen months after publication (13 May 2027). Under Rule 1 of G.S.R. 846(E), Rules 1, 2 and 17–21 commenced on publication, Rule 4 one year later, and Rules 3, 5–16, 22 and 23 eighteen months later. Re-check the Gazette and any later amendments/corrigenda before each release. Do not assume that a scheduled provision is already operative before its commencement date.

This product should be engineered now for the complete framework, with a release/legal checklist that distinguishes:
- obligations already in force on the release date;
- obligations scheduled to commence later;
- product safeguards adopted voluntarily ahead of commencement;
- other laws that apply independently.

### Role mapping is fact-specific

A customer operating a published website will commonly determine the purposes and means of collecting enquiries and may be the Data Fiduciary for that processing. DIMW may act as a Data Processor for customer-controlled enquiry data, but may separately be a Data Fiduciary for its own account, billing, support, security, and platform operations. Hosting, email, analytics, and database vendors may be processors or separate recipients depending on the actual arrangement. Do not hard-code a universal legal-role label: map each processing purpose and contract with counsel.

## 3. Data inventory and minimisation

Create a versioned processing inventory for each site and platform purpose. Each item records:
- purpose ID and plain-language purpose;
- data categories and exact active form field IDs;
- required/optional status and reason;
- source (visitor, owner, platform, integration);
- recipient/processor categories and locations where known;
- legal basis / processing ground, reviewed by the owner and legal reviewer;
- retention trigger and schedule;
- rights/contact route;
- whether children or sensitive/high-risk information may be involved;
- effective notice version.

Rules:
- Collect only what is necessary for the stated purpose.
- Default optional fields to off unless there is a clear reason.
- Never collect passwords, payment-card credentials, government identity numbers, health details, precise location, or other high-risk data in the v1 universal enquiry forms.
- No arbitrary custom fields, file uploads, attachments, payment collection, or free-form sensitive-data prompts in v1.
- Warn owners when a long free-text field could invite visitors to submit unnecessary sensitive information.
- Do not infer a person's age, health, religion, or other sensitive traits.

## 4. Visitor-facing notice and consent UX

### Notice

Generate a standalone, readable notice for each form. It must be understandable without requiring the visitor to hunt through another page. The notice is generated from verified owner configuration and the exact form schema, not from a generic template alone.

At minimum display:
- verified business/data-fiduciary name and contact;
- itemised field/data categories, including optional vs required;
- each specified purpose in plain language;
- relevant recipients/processor categories;
- retention period or meaningful criteria;
- link to full privacy policy;
- how to withdraw consent and exercise rights;
- grievance contact and response route;
- language selection where supported/required.

The notice must update when fields, purposes, recipients, or retention settings change. A stale notice must block publishing/submission until regenerated and approved.

### Consent

- Determine the applicable processing ground per purpose. Do not force a consent checkbox for every possible processing activity where another legally permitted ground applies; do not invent a "legitimate interests" basis.
- Where consent is used, capture a clear affirmative action. No pre-ticked boxes, bundled consent, dark patterns, or forced marketing consent.
- Marketing/newsletter consent must be a separate optional choice, off by default, and must not be a condition of submitting an enquiry.
- Withdrawal must be as easy as giving consent and must stop the relevant consent-based processing, subject to applicable legal exceptions.
- Do not describe an enquiry submission as consent to unrelated marketing, profiling, or onward sale.
- Store a minimal evidence record: site ID, form ID/version, purpose ID, notice/policy version or hash, affirmative action, timestamp, and withdrawal timestamp/status. Avoid retaining full IP/device fingerprints solely as consent proof unless separately justified and reviewed.
- A visitor must be able to read the notice before submitting. The submit action must not report success if required consent is missing.

## 5. Retention, erasure, and backup lifecycle

There is no single universal retention period for every form submission. Do not hard-code "180 days" or "one year" as the legal period for all customer enquiries.

Implement a purpose-based retention policy:
- owner selects a period or a counsel-reviewed retention rule for each purpose;
- UI explains the start event (for example, submission date, enquiry closure, or last meaningful interaction);
- the owner records why the period is necessary;
- platform validates that a selection exists and flags unusually long or indefinite retention;
- scheduled deletion/ anonymisation runs when the purpose ends, unless a documented legal obligation, dispute, or other permitted exception requires retention;
- a legal hold is explicit, reason-coded, access-controlled, time-limited, and auditable;
- deletion propagates to active tables, derived indexes, exports under platform control, and connected processors where contractually/technically supported;
- backups have a documented expiry/rotation schedule; deletion from active systems must not be falsely described as immediate physical erasure from every backup;
- the owner can see deletion status and any exception.

Keep security/audit logs separate from form-response content. DPDP Rule 6 contains a one-year log/security-related retention requirement for the specified purpose and scope when that rule commences; this does **not** mean all enquiry content must be retained for one year. Apply the rule to the correct log classes after legal review and the relevant commencement date.

## 6. Data rights and grievance workflow

Provide a public, accessible privacy request route and an owner inbox/work queue for:
- access / information about processing;
- correction and completion;
- erasure;
- consent withdrawal;
- grievance / complaint;
- nomination-related requests where applicable.

Workflow:
1. Receive request and issue a reference number.
2. Verify identity proportionately; do not collect extra identity documents by default.
3. Identify the correct site owner and processing purpose.
4. Route processor-held data requests to the responsible owner without unnecessary delay; DIMW separately handles requests for data for which DIMW is responsible.
5. Record acknowledgement, owner assignment, due date based on current applicable law/policy, action, exception, and completion.
6. Propagate approved corrections/deletions to relevant processors and systems.
7. Provide a clear outcome and escalation/grievance contact.
8. Keep a minimal audit trail without duplicating the personal data being deleted.

Do not publish a fixed statutory response deadline until counsel confirms the exact applicable provision and commencement. The product may set a stricter internal service target, clearly labelled as a platform target rather than a legal deadline.

## 7. Unified Responses Inbox privacy and security

- Strict tenant isolation: a site owner can access only submissions belonging to sites they are authorised to manage.
- Server resolves the published site, owner, active form definition/version, and policy version from trusted publication data. Never trust visitor-supplied owner IDs, site IDs, recipient IDs, or retention periods.
- Public submission endpoint uses server-side allowlisted schema validation, size limits, rate limiting, abuse controls, idempotency, and safe error messages.
- Private inbox operations require authenticated owner access and server-side authorisation on every read/export/update/delete.
- No public list/read endpoint, predictable submission ID access, or client-side service-role credentials.
- Encrypt traffic; apply appropriate encryption at rest, secret management, least privilege, backups, patching, and access monitoring.
- Log administrative access and security events without copying full answer contents into logs.
- Exports are private, short-lived, owner-authorised, and auditable.
- Read/archive status is not a substitute for deletion.
- Never expose submissions to platform staff or other tenants by default; exceptional support access must be narrowly scoped, justified, logged, and contractually disclosed.

## 8. Processor/vendor transparency and contracts

Maintain a current vendor/processor register covering database, hosting, email delivery, analytics, error monitoring, storage, support, and any integration that can receive personal data. For each vendor record:
- service and processing purpose;
- categories of data;
- processing location / transfer considerations;
- retention and deletion controls;
- security documentation and incident contact;
- contract / data-processing terms;
- subprocessor changes and owner-facing disclosure impact.

Do not activate a third-party integration that receives personal data until its data flow, contract, security posture, and disclosure have been reviewed. Cross-border transfers must be assessed against current Indian government restrictions and customer/sector obligations; do not promise that data always stays in India unless verified technically and contractually.

## 9. Children and high-risk processing

For v1, do not intentionally target children or enable collection of children's personal data. Add an explicit owner declaration about intended audience and a publish-time gate. If a customer wants a child-directed service or a form likely to collect children's data, block activation pending specialist legal review and implementation of applicable verifiable parental-consent and child-protection requirements. Do not enable behavioural monitoring or targeted advertising of children.

Similarly block high-risk categories and workflows (healthcare intake, financial credentials, identity-document uploads, biometric data, and similar) until a separate legal/security assessment and purpose-built controls exist. Do not imply that a generic contact form is suitable for those use cases.

## 10. Cookies, analytics, and tracking

- Maintain an inventory of cookies, local storage, pixels, analytics, embeds, and other tracking technologies actually used.
- No non-essential third-party analytics/advertising trackers by default.
- Disclose necessary vs optional technologies accurately; provide controls where required by applicable law and the chosen services.
- Do not claim that India has a universal cookie-banner rule for every cookie. Assess the actual technology, personal-data processing, other applicable laws, and visitors' jurisdictions.
- Consent preferences must be respected by the runtime and not merely stored in the UI.

## 11. Legal page generator

Generate editable drafts for:
- Privacy Policy / privacy notice;
- Terms of Use / Terms and Conditions;
- cookie/tracking notice where applicable;
- business contact and grievance details;
- conditional e-commerce policies (shipping, returns, refunds, cancellation, pricing, seller identity, etc.) only when the site actually offers those services and after the required owner inputs.

Rules:
- No fabricated legal name, address, registration number, contact, refund policy, governing law, or statutory statement.
- Mark incomplete fields and block publication of required legal disclosures.
- Policies must be derived from actual enabled features and integrations.
- Version each policy; retain the published version associated with each submission/consent record.
- Show a prominent "Draft — legal review required" status until the owner verifies the content.
- Do not display a "legally compliant" badge or guarantee.

## 12. Security incident and breach response

Build an internal incident workflow:
- detection and incident timestamp;
- scope and affected tenants/data categories;
- containment and evidence preservation;
- processor-to-customer escalation route;
- risk assessment and legal decision log;
- affected-person communications;
- regulator/authority reporting tasks and deadlines;
- remediation and post-incident review.

The DPDP Rules' Rule 7 describes notice to affected Data Principals without delay and Board intimation, with detailed follow-up information within 72 hours; Rule 7 is in the eighteen-month commencement tranche (scheduled 13 May 2027 based on the Gazette publication date). The platform should prepare the operational workflow now, while counsel confirms any current parallel duties under other applicable laws. Do not wait for the DPDP tranche if another law or contract already requires action.

## 13. Owner setup and publish gate

Before publishing a site with a data-collecting form, require:
- verified business/data-fiduciary name;
- privacy/grievance contact that works;
- intended audience declaration;
- purpose for each form and field category;
- applicable processing ground reviewed by the owner;
- required/optional field decisions;
- retention schedule and trigger;
- recipients/processors disclosure;
- generated privacy notice and full policy review;
- rights/withdrawal route;
- applicable sector/e-commerce declarations.

The publish gate must show actionable missing items. It must not fabricate missing values or silently allow a non-functional rights/contact route. Existing websites without forms should not be forced through irrelevant form-specific steps.

## 14. Implementation plan and acceptance gates

### Phase A — data model and policy engine
- Define versioned privacy configuration, processing-purpose records, field-to-purpose mappings, notice versions, consent evidence, retention schedules, rights requests, vendor register, and legal holds.
- Threat-model tenant boundaries and deletion propagation.
- No production migration.

### Phase B — form and notice integration
- Bind all six Universal Form definitions to explicit purpose IDs and field categories.
- Render dynamic notice and appropriate consent controls.
- Block submission if the notice is stale or required consent is absent.
- Keep marketing separate and optional.

### Phase C — secure submission and inbox
- Implement Testing001-only structured submission storage/RPC after security review.
- Server-side schema/version/site resolution; rate limit; idempotency; tenant RLS; owner-only inbox.
- Persist minimal consent evidence with each applicable submission.
- No production database or customer data.

### Phase D — retention and rights
- Implement scheduled deletion, legal holds, backup expiry documentation, privacy requests, withdrawal, and audit trail.
- Verify deletion across active storage and downstream processors.

### Phase E — legal pages and publish gate
- Add verified owner onboarding, generated policy drafts, processor disclosures, and publish-time blockers.
- Keep drafts clearly labelled pending owner/legal review.

### Phase F — operational readiness
- Incident response drills, vendor contract review, access audit, penetration/security tests, accessibility/language checks, and India-qualified legal review.
- Re-check Gazette amendments and commencement status before release.

### Minimum acceptance tests
- Visitor sees the exact fields and purposes before submitting.
- Optional marketing is off by default and independent of enquiry submission.
- No false success when consent is absent, the notice is stale, or storage fails.
- A notice/policy version can be reconstructed for each consented submission.
- Owner A cannot read, export, modify, or delete Owner B's responses.
- Visitor rights request routes to the correct responsible entity.
- Withdrawal changes the consent state and stops the relevant consent-based processing.
- Retention expiry deletes/anonymises eligible records and records the result.
- Legal hold prevents only the scoped deletion and is audited.
- Deletion and backup expiry claims match actual system behaviour.
- Vendor list and disclosures match enabled integrations.
- Child/high-risk collection is blocked unless a separately approved pathway exists.
- Incident workflow captures all required operational details and supports the applicable notification process.
- Publish gate blocks missing/false legal contact, purpose, notice, or retention configuration.

## 15. Explicit non-goals and legal limitations

- This specification is not legal advice and does not make DIMW or a customer's site automatically compliant.
- Generated policy text is a draft, not a substitute for qualified legal review.
- No universal fixed retention period is prescribed for all enquiry data.
- No assumption that every customer has the same legal role, sector rules, or processing ground.
- No production database migration, policy publication, or customer-data processing is authorised by this document.
- Do not mark a feature "compliant" merely because a checkbox, policy page, or dashboard exists.

## 16. Primary legal references

- DPDP Act, 2023 — India Code PDF: https://www.indiacode.nic.in/bitstream/123456789/22037/1/a2023-22.pdf
- DPDP Act commencement notification G.S.R. 843(E), 13 November 2025 — Official Gazette: https://egazette.gov.in/WriteReadData/2025/267647.pdf
- DPDP Rules, 2025 G.S.R. 846(E), 13 November 2025 — Official Gazette: https://egazette.gov.in/WriteReadData/2025/267650.pdf
- Corrigendum G.S.R. 892(E), 10 December 2025 — must be checked alongside the Rules.
- PIB / MeitY explanatory release: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190014

Re-verify these instruments and any later amendments, corrigenda, orders, exemptions, or sectoral laws before launch.
