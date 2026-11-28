# New Template and Editing System — Implementation Roadmap

**Status:** first template selected (Serene Studio); package reconciliation is active and the isolated schema-validation foundation has started.
**Isolation:** all new code lives under `src/site-studio/` and new migrations use additive `site_*` objects. Do not import legacy template components, legacy renderer code, legacy template CSS, legacy provisioning RPCs or legacy dashboard modules.
**Production:** no Production or Testing001 work is authorized by this roadmap.

## 1. When implementation starts

There are two distinct starts:

1. **Shared template engine and editor foundation:** may begin as soon as the declarative document/package contracts and component registration interface are frozen. This work does not require a final visual template selection.
2. **First actual template package:** product brief accepted: Serene Studio. Package implementation begins after its product-level schema is normalized to the canonical document and manifest contracts. No old esports, Garba, Business Starter or other legacy template is used.

The editor shell can be built alongside the renderer foundation. Template-specific editing controls are added when the first package's section schemas are approved.

## 2. Phase sequence

### Phase A — contract closure (current)
- Reconcile table and RPC contracts with canonical migrations.
- Close schema naming, SQL types, composite FKs, status allowlists, publication trigger semantics and registration version pinning.
- Resolve asset upload authorization, retention, cache invalidation and free-plan quota decisions.
- Correct all documentation/test-plan contradictions.
- Keep AAL behavior consistent with the currently tested platform-owner helper unless separately approved.

**Exit:** contracts are internally consistent and a local-only migration/test implementation can be authored without guessing.

### Phase B — shared engine foundation (started; validation prototype only)
Create a new isolated module tree:
- `src/site-studio/schema/`: document envelope and component prop validators. Initial implementation now exists for the bounded JSON-schema subset, manifest validation and canonical document checks; it is a prototype and still needs runtime tests and stricter schema coverage.
- `src/site-studio/packages/`: immutable package manifest registry and manifest hash verification.
- `src/site-studio/renderer/`: deterministic section renderer using a static component registry.
- `src/site-studio/editor/`: editor shell, selection state, property-panel contract, undo/redo boundary and preview mode.
- `src/site-studio/shared/`: typed IDs, validation results and safe asset references.

Rules:
- No dynamic imports or executable template code from JSON.
- Unknown section types, unsafe props, unknown theme tokens and invalid asset IDs fail closed.
- Renderer receives a validated document and an explicit package manifest; it never queries Supabase or accesses participant/payment data.
- Editor saves through the versioned draft RPC only; no direct table writes.
- Public preview uses the same renderer and validated immutable document as the editor.

**Exit:** package-independent renderer/editor shell passes unit tests with synthetic fixture manifests and cannot access legacy template modules. Current checkpoint is below this exit: only initial schema validators and tests have been authored; they have not been executed.

### Phase C — first template package
- Create a fresh package manifest and versioned visual implementation.
- Build its section components using only the shared design tokens and component contract.
- Define defaults, empty states, mobile layout, accessibility and section-specific editor controls.
- Add representative fixture documents and visual regression snapshots.
- Register the manifest hash in the trusted database release catalogue only through the approved release path.

**Exit:** template renders consistently in editor preview and public renderer; all package schemas and tests pass.

### Phase D — database and service implementation
- Author additive migrations for package releases, drafts, immutable versions, publication pointers, asset metadata and registration version references.
- Implement save/publish/rollback/current-version/registration RPCs and asset Edge Functions.
- Run migration replay, pgTAP behavior tests and two-connection concurrency harness against disposable local Supabase only.
- Verify legacy events without a site marker remain unchanged and marked events never fall back to legacy rendering.

**Exit:** all local tests pass; protected-data baseline is unchanged; migration review is approved.

### Phase E — product workflow integration
- Template gallery → selected package → create draft → editor → preview → publish.
- Organizer dashboard shows sites/drafts and publication state from the new schema.
- Published site route uses only the new renderer/current-version RPC.
- Registration is pinned to the published version.
- Legacy routes remain isolated until replacement parity and migration criteria are explicitly approved.

**Exit:** end-to-end tests pass in an isolated preview environment connected only to Testing001 after separate explicit authorization.

## 3. First template brief (received)

The product owner supplied the Serene Studio brief on 2026-11-10. Its package-specific reconciliation is tracked separately. The approved brief records:
- Template name and target audience.
- Main job the site must perform.
- Required sections and section order.
- Visual reference or approved design direction.
- Required registration fields and validation.
- Whether the first package is free or paid (payment/subscription implementation remains out of scope unless separately approved).

No assumption may be made from legacy template code. Enquiry submission backend is a separate privacy/security design and must not reuse event registrations.

## 4. Work order and ownership

1. Architecture manager closes contracts and local test harness.
2. Renderer/editor foundation is implemented in isolated modules.
3. Product owner approves first package brief.
4. Template package is implemented against the frozen renderer contract.
5. Backend migrations/services are implemented and tested locally.
6. Workflow integration happens only after backend and renderer acceptance.

## 5. Safety gates

- No modifications to Production Supabase, Testing001 Supabase or the Production Worker.
- No migration deployment, bucket creation, Edge Function deployment or public route switch without explicit approval.
- No destructive legacy cleanup as part of the replacement build.
- No reuse of legacy template components, package IDs, CSS, provisioning RPCs or dashboard state.
- Every phase updates `DOCUMENTATION.md` and `docs/PROJECT-CONTINUITY/START-HERE.md`.
