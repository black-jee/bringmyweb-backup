# Template on Demand — product and engineering handover

## Customer journey

1. A visitor browsing the Site Studio template gallery selects **Request a custom template** when the available designs do not fit.
2. A short guided form collects their name, email, optional phone number, preferred contact method, project category, requirements, available days, time windows, and device time zone.
3. Availability is selectable: one or more weekdays or **Any day**; Morning (9 AM–12 PM), Afternoon (12 PM–4 PM), Evening (4 PM–8 PM), or **All time / Flexible**.
4. The form requests a **free 30-minute consultation**. Submission creates a request, not a confirmed appointment.
5. BHAVISHYA shows the request in its private **Template requests** inbox and dashboard notifications. The owner contacts the customer, chooses the mutually agreed date/time in BHAVISHYA, and saves the confirmation. The request moves to Call scheduled and the exact timestamp is stored.
6. The owner updates progress through New, Contacted, Qualified, Quote prepared, Call scheduled, Call completed, Template in progress, Added to gallery, or Closed.
7. After the template package is built and registered in the Site Studio gallery, the owner marks the request **Added to gallery**. No automatic AI template generation or automatic publishing is implied.

## Customer form

- Email is required for a reliable reply. Phone is optional unless Phone or WhatsApp is selected as the contact method.
- A honeypot field, strict request-size limit, server-side validation, an HTTPS origin allowlist, IANA time-zone validation, and the existing per-IP rate-limit RPC protect public intake. Explicitly configured origins are exact matches; Bring My Web Vercel Preview deployments are accepted only when their hostname matches `bringmyweb-<deployment>-bhavishyacodzs-projects.vercel.app`. Originless requests are rejected.
- Customer-selected times are stored with the browser's IANA time-zone name; they are preferences, not reserved calendar slots.
- The form explicitly tells customers the call is not confirmed until the owner contacts them.

## BHAVISHYA inbox

- The dashboard inbox reads public.consultation_requests only after owner authentication and the table's owner-only RLS policy.
- The inbox refreshes every 30 seconds while open. Dashboard notifications also poll for new Template on Demand requests every 30 seconds.
- Progress updates change only the status column. Call confirmation updates only status plus confirmed_call_at; the database trigger updates updated_at. The proposal grants the owner these two update columns only.
- Contact information and requirements are shown only inside the private owner dashboard. Customer submissions are not published.

## Pricing

The consultation is free. Custom-template creation/publishing prices remain intentionally undecided and configurable later; the form does not promise a template price or charge a customer.

## Preview activation status — 27 November 2026

- The Testing001 Preview database schema has the Template on Demand migration applied.
- The Testing001 Preview `request-consultation` Edge Function is deployed and active at version 13 (`verify_jwt=false`).
- Version 13 was built from the `bhavishya-dashboard-modification` source with the shared request-body and rate-limit helpers bundled inline. The deployed bundle was fetched back and verified to contain the correct email and phone regexes, with no double-escaped versions.
- Version 12's earlier live logs showed OPTIONS 204 and POST 400/200. The log query after the version 13 deployment returned only version 12/older entries; it did not yet provide a version 13 form submission to confirm end-to-end behavior.
- Regression assertions now check the exact email and phone regex source text so a future deployment bundle cannot silently double-escape them.
- The CORS fix remains strict: HTTPS origins must be explicitly configured or match the Bring My Web Vercel team/project deployment hostname pattern. Originless requests remain rejected; no wildcard CORS origin is used.
- The Edge Function was redeployed to Testing001 Preview only. The Vercel website was **not** redeployed. No Production database, Production Edge Function, or Production deployment was changed.

## Remaining verification

- Run the focused Template on Demand tests and full release checks in an approved development environment; specifically confirm the new exact-source regex assertions pass.
- After explicit approval, redeploy the corrected Edge Function bundle to Testing001 Preview only, verify the OPTIONS response from the current Preview origin, then submit a real Preview form and verify the saved request appears in the owner-only BHAVISHYA inbox.
- Keep the production function, production database, and production website untouched unless separately approved.
