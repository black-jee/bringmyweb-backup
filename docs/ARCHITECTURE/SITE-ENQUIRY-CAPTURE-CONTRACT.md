# Site Enquiry Capture — Privacy and Security Contract

**Status:** proposed contract; no schema, RPC, Edge Function, bucket or deployment exists.
**Purpose:** receive general business enquiries from published sites, including Serene Studio.
**Separation:** this is not event registration and is not payment processing.

## 1. Data boundary

An enquiry is a message from a visitor asking a business to contact them. It must not be stored in public.registrations, registrations.custom_fields, payment-evidence or site asset storage.

Release 1 minimum fields:
- enquiry_id: server-generated UUID.
- event_id/site owner scope: resolved from the published site route, not trusted from a visitor-supplied owner ID.
- site_version_id: exact immutable published version used to render/validate the form.
- name: trimmed, bounded string.
- phone: optional bounded string, normalized where possible.
- email: optional bounded string, normalized lowercase.
- service_interest: optional bounded value that must match a service option in that exact published version.
- message: bounded plain text.
- created_at: server timestamp.
- status: server-controlled state such as new, read, archived; no visitor control.

Do not collect date of birth, home address, government identifiers, health details, payment details, attachments or unrelated profile data. A service enquiry may mention sensitive information voluntarily; display a brief instruction not to submit medical or other sensitive details in the message field.

## 2. Validation and version binding

- Public submission resolves the event's current publication pointer server-side.
- The function validates the payload against the enquiry configuration in that exact published document.
- It stores the exact site_version_id used for validation.
- If the current version changes during submission, the transaction must either pin the version validated under the event lock or return a retryable version conflict. Never validate against one version and record another.
- Service-interest values must match the services list from the same immutable version.
- At least one contact channel is required: phone or email. Serene Studio's requirePhone option controls the preferred channel, but must not permit both phone and email to be absent.
- Reject unknown fields, HTML, script, markup, oversized payloads, invalid URLs and arbitrary asset references.
- Escape plain text at render time; never render visitor messages as HTML.

## 3. Public submission boundary

A dedicated public Edge Function (proposed name: site-enquiry-submit) is the only visitor write path.

It must:
- accept HTTPS POST only and enforce a strict content-type/body-size limit;
- derive site/event identity from a validated route token or opaque public site identifier, never from a trusted-looking body owner ID;
- read the current published version through the trusted publication boundary;
- apply server-side schema validation;
- apply layered abuse controls: per-IP and per-site rate limits, honeypot, minimum completion time where practical, payload limits and abuse telemetry;
- avoid revealing whether a particular email/phone already submitted an enquiry;
- return a generic success response that does not expose database IDs or owner details;
- never expose service_role credentials or internal SQL/storage errors;
- avoid logging message, phone, email or IP in ordinary application logs. If IP-based rate limiting needs an identifier, use a short-lived keyed digest and define its expiry.

Client-side button disabling and honeypot are not security controls by themselves.

## 4. Organizer access

- No anon SELECT, list, search or enumeration of enquiries.
- Owner access must be checked against the event's organizer ownership and active-account status.
- Delegated editor/viewer access is not implicitly granted access to enquiries; a separate explicit permission is required if introduced.
- Enquiry reads use a dedicated owner-authorized RPC or API. No broad policy on registrations or participant tables is added.
- Enquiry content is private owner data and must never be included in public site rendering, page metadata, analytics events or public cache.
- Access to enquiries must not grant access to event registrations, payment evidence or site asset metadata.

## 5. Retention, deletion and export

Retention duration is a product/legal decision and remains open. Before implementation, specify:
- default retention period;
- owner-initiated deletion/archive behavior;
- account/event closure behavior;
- export format and authorization;
- backup expiry behavior;
- whether archived records remain searchable to the owner.

No automatic indefinite retention is assumed. Avoid retaining raw IP addresses or unnecessary request metadata. Deletion must not cascade into registrations or payment evidence.

## 6. Abuse, reliability and accessibility

- Apply per-site and per-network rate limits with bounded storage and a clear reset window.
- Use a honeypot as a supplementary signal, not the only spam defense.
- Preserve form input on recoverable network failure in the browser.
- Disable duplicate submission while the request is in flight; server idempotency or duplicate suppression must still protect retries.
- Return field-level validation errors only for safe, expected validation failures.
- Use accessible labels, error summaries, aria-live status and keyboard-operable controls.
- The published form must clearly identify the business as the recipient and state that submitting sends the visitor's details to that business.

## 7. Decisions required before backend implementation

1. Confirm retention duration and archive/delete semantics.
2. Decide whether delegated roles may view enquiries; default is owner-only.
3. Decide whether the owner dashboard needs export in release 1; default is no export until authorized.
4. Define privacy notice wording and consent/notice behavior for public forms.
5. Choose the rate-limit implementation compatible with the free-first deployment constraints; do not introduce a paid dependency without approval.

## 8. Required tests

- Visitor cannot list/read enquiries or enumerate owner/event data.
- Visitor cannot submit for an unpublished, unmarked or invalid site.
- Visitor-supplied event_id, organizer_id, site_version_id and status are ignored/rejected.
- Payload validates against current immutable version and service dropdown options.
- Version race cannot validate against V1 and pin V2.
- Phone/email cross-field rule always requires one contact route.
- HTML/script and unknown fields are rejected or safely treated as plain text.
- Rate limits work across concurrent requests and do not rely on browser controls.
- Owner can read only enquiries for owned active events.
- Delegated user cannot read enquiries without explicit permission.
- Enquiry access cannot expose registrations, payment evidence or private site assets.
- Logs and error responses do not expose visitor message/contact data.
- Retention and deletion behavior matches the approved policy.

**No database object, migration, RPC, Edge Function, rate-limit store or deployment is created by this document.**
