# Deployment Center — BringMyWeb / BHAVISHYA

**Last verified:** 26 November 2026

This file is the canonical deployment-routing reference. If older notes conflict with this policy, use this file for current account and platform selection. Historical deployment records remain historical evidence and are not rewritten.

## Primary deployment center

- **Vercel account:** `bhavishyanamdeo23@gmail.com`
- **Vercel team:** Sudesh
- **Team ID:** `team_VeaSn5sbeVBt9n5i6pULaQZ5`
- **Canonical project:** `bringmyweb`
- **Project ID:** `prj_v8tU2wWrkMe2wikJMz2VDdqAcseD`
- **Git repository:** `bhavishyacodz/bringmyweb`

Use this account and project first for canonical Vercel deployment searches, status checks, preview links, and main website/dashboard link questions.

## Other hosting and accounts

- **Temporary Vercel account:** `sudeshnamdeo888@gmail.com`. Temporary and experimental deployments only. Never treat its URLs as canonical links unless the user explicitly asks for that temporary deployment.
- **Render:** secondary/alternate hosting. Clearly label Render URLs and deployment state; do not call Render the main Vercel deployment center.
- Do not conflate similarly named projects, accounts, preview services, or historical deployments.

## Latest verified BHAVISHYA dashboard Preview

- **Status:** READY (Vercel-confirmed)
- **Deployment ID:** `dpl_DnBeVgqozaFD8Q2raXZaAxF7qcYD`
- **Project:** `bringmyweb`
- **Branch:** `bhavishya-dashboard-modification`
- **Commit:** `a2e329f3b907f91d1141907fcb8364f38122b889`
- **Deployment URL:** https://bringmyweb-j0oj0yeh3-bhavishyacodzs-projects.vercel.app
- **Dashboard route:** https://bringmyweb-j0oj0yeh3-bhavishyacodzs-projects.vercel.app/bhavishya
- **Branch alias:** https://bringmyweb-git-bhavishya-dashboa-897c66-bhavishyacodzs-projects.vercel.app
- **Environment:** Preview, not Production.

The dashboard route is the BHAVISHYA app route. Do not invent or substitute a URL if a later deployment changes the alias; verify the latest READY deployment first.

## Deployment and release guardrails

1. Never deploy, promote, assign production aliases, change deployment settings, or merge to `main` without the user's explicit permission.
2. Permission for one deployment does not authorize future deployments.
3. Keep Production resources untouched unless separately and explicitly authorized. This includes production Supabase, auth, RLS, migrations, storage, payment settings, and customer data.
4. Prefer a Preview deployment from the requested feature branch. State the branch, commit, account, project, environment, and verified status.
5. A deployment is successful only after Vercel reports **READY**. BUILDING, QUEUED, ERROR, CANCELED, or rate-limited are not successful deployments.
6. Do not present an older deployment, temporary-account URL, or Render URL as the latest canonical Vercel link.
7. If the primary account/project is unavailable or deployment quota is exhausted, report the blocker. Do not silently switch accounts or providers.

## Link-selection procedure

When asked for the website, dashboard, or latest deployment link:

1. Inspect the Vercel team **Sudesh** under `bhavishyanamdeo23@gmail.com`.
2. Inspect project `bringmyweb`.
3. Find the latest deployment for the requested branch and confirm its commit SHA and **READY** state.
4. Use the deployment's actual URL and the verified app route (for BHAVISHYA, `/bhavishya`).
5. Label Preview versus Production accurately. If no current READY deployment is verified, say so and do not guess.

## Related continuity records

- [Project continuity start page](PROJECT-CONTINUITY/START-HERE.md)
- [Main documentation log](../DOCUMENTATION.md)
