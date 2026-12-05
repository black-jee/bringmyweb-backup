# Live payment function manifest v1

Deploy these ten functions as one package with the SQL modules in `MANIFEST.md`.
Check the source SHA-256 values before upload. The browser-callable functions
require JWT verification; webhook functions verify their own provider signature
from the raw request body and therefore do not require a Supabase JWT.

| Function | JWT | SHA-256 |
| --- | --- | --- |
| `create-site-live-publishing-order` | required | `ff1e1ffb19abef815fec6810a5af1bcd88b708edb876d1f7e03805e4dace439d` |
| `verify-site-live-publishing-payment` | required | `8552b91d56a3ea2d771f8abe4a22826a3bf6843ed4727c2496456123c8b4ae7d` |
| `reconcile-site-live-publishing-order` | required | `71556109df1f75a51c48a44be18083bfd6a570fca32a4086176d92820e1f49a4` |
| `reconcile-my-site-live-publishing-order` | required | `7083d80ad9426c909042d68448373c72d3af096ef27fca78ad503f9c723ecf91` |
| `razorpay-live-order-webhook` | not required | `1395d101c5763bd4ade187e52e09919b320ecc8b61b21325a45dd722cab34abe` |
| `razorpay-live-site-publishing-webhook` | not required | `06ac7cd10be38a3c530d1d4d310169fbc3d4393bd366758f274d26e616bfa989` |
| `create-site-live-payment-upgrade-order` | required | `1ca163d7b3840837ef18b59f3fda05435ab1de41fa32fc63e12444d89e207cfd` |
| `verify-site-live-payment-upgrade` | required | `4b1e9186ebdb7bcee0ba3239f49282e4f2f9a26496fb93a6ef37c2b5431cdb0b` |
| `reconcile-site-live-payment-upgrade-order` | required | `36633f7a7b25c363ac61f70ef4fdf35e19250aa4bda6d8744742bfecaa8fb9ba` |
| `razorpay-live-payment-upgrade-webhook` | not required | `0e0dcc47a7a0e8953fcafc6b35d395422711fdb708290bd0cfffa569ed30d71a` |

All ten handlers fail closed unless the target is the Production project,
Razorpay is in Live Mode, required secrets are present, and the relevant
server-side release gates are explicitly enabled. Deploying source alone does
not enable charges.
