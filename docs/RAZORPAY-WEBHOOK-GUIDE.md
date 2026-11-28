# Razorpay Webhook Setup Guide (Testing001)

This guide covers the Bring My Web Razorpay **test-mode** webhook integration for the isolated Testing001 Supabase project. It is documentation only; adding this file does not configure secrets, enable checkout, create an order, or deploy anything.

## Safety and scope

- Supabase project: Testing001 (`vctyqqzedytovfsayqae`).
- Webhook endpoint:
  `https://vctyqqzedytovfsayqae.supabase.co/functions/v1/razorpay-order-webhook`
- Use Razorpay **Test Mode** only.
- Do not use production API keys or a production webhook endpoint.
- Never paste Key Secret, webhook secret, or reconciliation token into chat, GitHub, source files, screenshots, or client-side environment variables.
- The webhook endpoint is designed to be called by Razorpay; its Edge Function has JWT verification disabled so Razorpay can reach it. Authenticity must be established by validating Razorpay's webhook signature with the configured webhook secret.
- Keep the existing `DIMW_` configuration names unchanged.

## 1. Add Supabase Edge Function secrets

Open the Testing001 project's Edge Function secrets page:

https://supabase.com/dashboard/project/vctyqqzedytovfsayqae/functions/secrets

Add these secrets (values are entered directly in Supabase; do not share them):

| Secret name | Value to enter |
|---|---|
| `RAZORPAY_MODE` | `test` |
| `RAZORPAY_KEY_ID` | Razorpay **Test Mode** Key ID (`rzp_test_...`) |
| `RAZORPAY_KEY_SECRET` | Matching Razorpay **Test Mode** Key Secret |
| `RAZORPAY_WEBHOOK_SECRET` | The webhook signing secret created in the Razorpay dashboard in the next section |
| `DIMW_BILLING_RECONCILIATION_TOKEN` | A strong, randomly generated token (at least 32 characters); keep it private |

Do not substitute the API Key Secret for the Webhook Secret. They are separate credentials.

## 2. Create the Razorpay webhook

1. Sign in to the Razorpay Dashboard.
2. Switch to **Test Mode** before configuring anything.
3. Open **Account & Settings → Webhooks** (the exact menu wording may vary).
4. Choose **Add New Webhook**.
5. Enter the endpoint URL shown above.
6. Create a strong webhook secret and save it securely.
7. Subscribe to the `order.paid` event.
8. Save the webhook configuration.
9. Copy the webhook signing secret into the Supabase secret named `RAZORPAY_WEBHOOK_SECRET`.

The webhook secret in Razorpay and the value in Supabase must match exactly. If you rotate the webhook secret, update Supabase to the new value as well.

## 3. What happens when a test payment is completed

- Razorpay sends an `order.paid` webhook to the Supabase endpoint.
- The function validates the request signature using `RAZORPAY_WEBHOOK_SECRET`.
- Only a validly signed event should be trusted for payment status.
- The server-side payment/order record is reconciled; the browser return page is not proof of payment.
- Duplicate webhook deliveries must be handled idempotently; do not treat a retry as a second payment.

A successful webhook delivery in Razorpay is not, by itself, proof that the application has published a site. The application must still pass its own payment verification, entitlement, and publishing checks.

## 4. Safe test checklist

- Confirm the Razorpay dashboard is in Test Mode.
- Confirm the Supabase URL belongs to Testing001.
- Confirm all five secrets are saved in Supabase without exposing their values.
- Confirm the webhook URL is exactly the endpoint above.
- Confirm `order.paid` is selected.
- Use only Razorpay test credentials and test payment instruments.
- Check the Razorpay webhook delivery log and the Supabase Edge Function logs for the delivery result.
- Verify the corresponding test order reaches the expected paid/reconciled state before testing any publish flow.

Do not use real payment details or live-mode credentials for this test.

## 5. Current feature gates and limitations

The following gates are intentionally **not enabled** by this setup:

- `DIMW_BILLING_CHECKOUT_ENABLED`
- `DIMW_BILLING_TERMS_APPROVED`
- `DIMW_BILLING_TAX_APPROVED`
- `DIMW_BILLING_ADULT_REPRESENTATIVE_VERIFIED`

Do not set these flags merely to make a test button appear. Merchant terms, tax treatment, and authority to operate the merchant account must be reviewed and confirmed by an authorized adult business representative. Technical test credentials do not replace those approvals.

The Testing001 payment migration and four payment Edge Functions were previously installed, but the Render test site build had not yet passed its release checks. Therefore this guide does **not** claim that end-to-end checkout or publishing is currently ready.

## 6. Troubleshooting

- **Webhook signature fails:** Check that the Supabase `RAZORPAY_WEBHOOK_SECRET` exactly matches the secret configured for that webhook in Razorpay Test Mode. Do not use `RAZORPAY_KEY_SECRET` here.
- **No webhook delivery appears:** Confirm Test Mode, endpoint URL, saved webhook, and selected `order.paid` event.
- **Webhook returns an error:** Inspect the Razorpay delivery response and Testing001 Edge Function logs. Do not disable signature verification to get a passing response.
- **Payment shows paid in Razorpay but not in the app:** Use the server-side verification/reconciliation path and inspect the order record. Do not manually mark an order paid or publish from a browser redirect.
- **Checkout remains disabled:** The feature gates above are separate from webhook configuration and remain intentionally off until the required approvals and release checks are complete.

## Related payment functions

- `create-site-publishing-order` — creates a server-side publishing order.
- `verify-site-publishing-payment` — verifies a payment result server-side.
- `razorpay-order-webhook` — receives and validates Razorpay webhook events.
- `reconcile-site-publishing-order` — performs server-side reconciliation.

All testing in this guide is scoped to Testing001. Do not point these instructions at Production.
