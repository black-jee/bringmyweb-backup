# Live payment function manifest v1

Deploy these ten functions as one package with the SQL modules in `MANIFEST.md`.
Check the source SHA-256 values before upload. The browser-callable functions
require JWT verification; webhook functions verify their own provider signature
from the raw request body and therefore do not require a Supabase JWT.

| Function | JWT | SHA-256 |
| --- | --- | --- |
| `create-site-live-publishing-order` | required | `8a8a85f785d2b4f9eff492240b641841896b3a87ecd47bb32e00b150792dd49a` |
| `verify-site-live-publishing-payment` | required | `8552b91d56a3ea2d771f8abe4a22826a3bf6843ed4727c2496456123c8b4ae7d` |
| `reconcile-site-live-publishing-order` | required | `1edf30c8156b765505bb15006f87daf4ba2fd5ef49588ed40b60c7d3c94dd0ed` |
| `reconcile-my-site-live-publishing-order` | required | `3a2d9a15d3dacf6d9f005add9022c98021d02f7cefd7a874bc7d83bbd2e5b392` |
| `razorpay-live-order-webhook` | not required | `1395d101c5763bd4ade187e52e09919b320ecc8b61b21325a45dd722cab34abe` |
| `razorpay-live-site-publishing-webhook` | not required | `06ac7cd10be38a3c530d1d4d310169fbc3d4393bd366758f274d26e616bfa989` |
| `create-site-live-payment-upgrade-order` | required | `e7aab33de25a1878c8c69e2a34dc9a7a8d49630afaff8b5da597e449f7381994` |
| `verify-site-live-payment-upgrade` | required | `4b1e9186ebdb7bcee0ba3239f49282e4f2f9a26496fb93a6ef37c2b5431cdb0b` |
| `reconcile-site-live-payment-upgrade-order` | required | `e00ddb37405ae2784f4bfc875b76788eed4bcb113d69d9a2365f119c958e4bdb` |
| `razorpay-live-payment-upgrade-webhook` | not required | `0e0dcc47a7a0e8953fcafc6b35d395422711fdb708290bd0cfffa569ed30d71a` |

All ten handlers fail closed unless the target is the Production project,
Razorpay is in Live Mode, required secrets are present, and the relevant
server-side release gates are explicitly enabled. Deploying source alone does
not enable charges.

Base checkout now imports the shared `supabase/functions/_shared/claimed-base-order.ts` (SHA-256 `6fa9ebe462916a356f9dd2e124590051a4f84943338acde31965340e0bee0630`). Include it in both lane deployments; an ambiguous HTTP result or lost attach response retains the same durable claim. The retired base-fail RPC must not be granted to the new Live handlers.

## Reconciliation hardening candidate (not deployed)
The three reviewed reconciliation source pins above supersede the originally hosted v1 handlers only after explicit Production approval. Include `supabase/functions/_shared/live-reconciliation-transport.mjs` (SHA-256 `e9f55bc24eabea5f4d34b18b2b0c5b40676be72e2ea1b5a03b3c278a8aefa05b`). Live-only GET transport bounds streamed responses before parsing; no changes to deployed Testing001 transport, grants, flags or provider credentials. Retain existing capture evidence and uncertain-order protections.
