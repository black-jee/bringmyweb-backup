# Site Studio — Independent Data and Runtime Contract

**Status:** Initial database foundation applied to Testing001; frontend integration and end-to-end verification remain in progress.
**Applies to:** the new Site Studio replacement only.
**Hard boundary:** Site Studio must not depend on legacy events, organizers, registrations, legacy template keys, or legacy payment-evidence records.

## 1. Identity and ownership

### Primary Bhavishya owner access

The primary platform owner may also use Site Studio as a normal, self-owned website workspace. The frontend permits this only when both conditions hold: the authenticated profile has `platform_role = 'owner'`, and the Auth email matches the provisioned Bhavishya owner identity (`bhavishyanamdeo23@gmail.com` or its internal username-login alias `bhavishya@auth.bhavishyacodz.invalid`). Other platform-owner identities remain blocked from this entry point.

This is not a platform-wide Site Studio administrator grant. Site Studio queries and writes remain scoped to the authenticated `auth.uid()`; the owner can access only projects, drafts, versions, publications, enquiries and assets owned by that same UUID. Existing owner authorization in the separate Bhavishya Dashboard is unchanged. No role, profile, Auth identity, database policy, or customer data is changed by this frontend exception.

- Every Site Studio site is owned directly by an authenticated auth.users.id UUID.
- The database derives ownership from auth.uid(); client-supplied owner IDs are not trusted.
- Site Studio identifiers are independent UUIDs: site_projects.id, site_drafts.id, site_versions.id.
- No Site Studio foreign key points to a legacy platform table.
- No legacy table is altered to add a Site Studio foreign key.

## 2. Testing001 schema implemented
| Relation | Responsibility | Access boundary |
|---|---|---|
| site_package_releases | Trusted package/version/schema catalogue | Active releases readable; no client writes |
| site_projects | User-owned site name, slug and lifecycle | Owner RLS; narrow public columns only for published sites |
| site_drafts | One mutable working document per project | Owner-only RLS; revision starts at 1 |
| site_versions | Immutable snapshots created on publish | Owner reads/inserts; anonymous read only for current published version |
| site_publications | Current published-version pointer | Owner-only writes; anonymous sees published pointer metadata only |
| site_enquiries | Private owner inbox records | Owner-only reads; public submission endpoint not implemented yet |

All six tables have RLS enabled. Site Studio does not reference legacy event or organizer tables. Indexes cover owner access and the new foreign-key relationships.

## 3. RPCs implemented
- create_site_draft(text,text,text,integer,jsonb): creates a project and its first draft; owner comes from auth.uid(); package release must be active. Returns project ID, draft ID and revision.
- load_site_draft(uuid): loads only an owned draft and returns the independent draft envelope.
- save_site_draft(uuid,bigint,text,text,integer,jsonb): updates only the owned draft with the expected revision; stale writes return site_draft_revision_conflict and are never retried.
- publish_site_version(uuid,bigint): snapshots the exact current draft revision and moves the publication pointer atomically.
- unpublish_site(uuid): unpublishes without deleting the project, draft, versions or enquiry records.
- get_published_site(text): public read-only renderer lookup. It is SECURITY INVOKER, with published-only RLS and narrow column grants; it does not expose owner IDs or drafts.

Authenticated RPCs are granted only to authenticated. The public renderer is granted to anon and authenticated. No Site Studio SECURITY DEFINER function was added.

## 4. Still to implement
- Frontend authentication and dashboard that do not query the legacy organizers table.
- Template selection that calls create_site_draft with the trusted Serene Studio package document.
- Editor load/save wired to the draft adapter and server revision.
- Read-only preview from the same draft document.
- Publish/unpublish UI and public route that resolves get_published_site(slug).
- Public enquiry submission through a bounded server endpoint with validation, origin checks and rate limiting; direct anonymous table writes remain denied.
- Asset upload pipeline with private ownership-scoped storage paths and validation.
- Two-account ownership isolation, revision-conflict, publication and anonymous public-read integration tests.

Payments, event registrations and payment evidence are not part of the first Serene Studio release.

## 5. Migration and verification record
Applied to Testing001 only:
- 20261111014424_site_studio_independent_foundation
- 20261111014506_site_studio_publication_access_hardening

Post-migration checks confirmed all six tables have RLS enabled and all six RPCs exist. Security advisor no longer reports the public renderer as SECURITY DEFINER. Performance advisor no longer reports Site Studio foreign-key index gaps. Existing unrelated platform warnings remain unchanged.

The migrations are committed in supabase/migrations/ on the isolated work branch. Production Supabase and the Production Worker were not touched. Do not claim the system ready or deploy preview until the frontend and owner-session/public-route tests are complete.

## 6. Independent frontend vertical slice
- The separate authenticated workspace is mounted at /studio and uses Supabase Auth directly; it does not import or render OrganizerWorkspace.
- The workspace lists only the signed-in user's site_projects and associated site_drafts.
- Create Site calls create_site_draft with the released Serene Studio manifest/default document.
- Editor loads through the Site Studio draft adapter and saves through the revision-checked save_site_draft RPC.
- Publish calls publish_site_version after saving the current editor document.
- Public /site/:slug pages call get_published_site and render only the published snapshot.
- Public enquiry submission, asset uploads, and complete real-account/mobile end-to-end tests remain outstanding.

## 7. Additional privilege hardening
Applied migrations:
- 20261111014907_site_studio_revoke_implicit_anon_table_grants
- 20261111015013_site_studio_rpc_write_boundary

Anonymous table grants were explicitly revoked and only the required public columns were re-granted. Direct browser INSERT/UPDATE/DELETE privileges were revoked from the Site Studio project, draft, version, publication and enquiry tables. Writes now pass through SECURITY INVOKER public wrappers that call private-schema SECURITY DEFINER routines. Each private routine uses an empty search_path, derives the owner from auth.uid(), and performs the ownership/revision check itself. The private schema is not intended to be exposed through the Data API.
