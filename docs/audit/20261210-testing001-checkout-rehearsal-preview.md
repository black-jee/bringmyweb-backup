# Testing001 checkout rehearsal and Preview deployment — 10 December 2026

- Preview deployment dpl_BdGgxJ8KdyXedoo8Q4vHeJkTrrPb READY, target non-production, commit 36f32b106a5c05aef917642bc198710250e5d3dc.
- URL https://bringmyweb-backup-p27qwhya9-black-jee.vercel.app
- Complete application CI 48497061181 passed; endpoint smoke CI 48497090652 passed.
- Testing001 preview/schema/base test payment readiness true.
- Executed actual installed public quote, reserve and submit RPCs under simulated owner JWT claims for eligible existing drafts in a rollback-only transaction. Checkout, monthly and flex switches enabled only inside that transaction. Each term exercised in independently rolled-back PL/pgSQL subtransaction; exact quote/order amount, term, project, INR, Test Mode, absent provider ID and repeated submission equality verified. Deferred constraints forced immediate.
- BioStudio 7/30/90/365-day amounts in minor units: 10500/39900/54900/199900. SkillBridge: 13300/49900/74900/249900. These are account-specific observed quotes, not universal promised prices.
- Eight of eight order rehearsals passed; no provider request made. Independent post-rollback inspection: checkout/monthly/flex false; quotes=0, reservations=0, commercial orders=0, settlements=0; 19 pre-existing ordinary orders preserved.
- Preview commercial checkout UI flag remains absent. Review-only deployment; no customer payment activation. Actual authenticated HTTP/Browser and provider capture remain pending. No Production modification.
