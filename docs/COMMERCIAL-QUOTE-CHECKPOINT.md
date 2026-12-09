# Test Mode publishing quotes

Testing001 migration 20261209142344 installs commercial-test-quote-snapshots.sql. The optional commercial price review requests a server-issued quote bound to the signed-in account, project, draft, package and catalogue revision. Refresh reuses the current quote until its terms change or it expires. The lifetime is 15 minutes, capped by the end of any applied personal offer. Historical quote rows preserve the original amounts and offer identity.

Local SQL fixtures verified reuse, price preservation after revocation and a customer's first purchase, and denial on a different account. Testing001 permission inspection verified anonymous callers cannot execute the quote function and authenticated users cannot edit the quote table. No hosted customer quotes were created during installation.

The next payment integration must consume the exact quote on the server, recheck acquisition eligibility, reserve any one-use offer transactionally, recover or release the reservation when an order fails, and reconcile verified capture against the frozen amount. Existing Razorpay Test Mode orders still use the legacy plan amounts. The quote is currently available only through the optional price-review UI.

## Pre-checkout reservations

Testing001 migration 20261209142627 installs commercial-test-quote-reservations.sql. The optional customer review can now reserve, recover on reload, and release a quote. Each account can hold one unsubmitted reservation. A retry with the same request ID returns the original result. Expiry or cancellation frees the account for a different quote. The server rechecks the selected quote before creating a new reservation. Existing Test Mode checkout rejects commercial quote and reservation identifiers before contacting Razorpay.

The SQL fixture exercised replay, competing request IDs, another account, repeated cancellation, stale pricing and expiry. The 1,685-test frontend suite, release checks and Vite bundling passed. Hosted permission checks confirmed anonymous reserve and direct customer table updates are denied. Provider order creation, capture and entitlement fulfilment for these commercial reservations remain pending. No customer order was created during installation.
