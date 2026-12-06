# R2 Testing001 checkpoint — 2026-12-07

- Installed Testing001 migration: `20261206185204_r2_asset_quota_foundation`.
- R2 RPCs are service-role-only; the reservations table was empty after installation.
- Deployed `bringmyweb-assets-preview` with the private `bringmyweb-assets-preview` R2 binding and `R2_UPLOAD_ENABLED=false`.
- Vercel Preview has `VITE_SITE_R2_UPLOAD_ENABLED=false`; Production was not modified.
- Site Studio regression suite: 1,448 passed, 0 failed.
- No real R2 upload, delivery, cleanup, or credentials have been released.
