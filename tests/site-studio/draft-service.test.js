import test from "node:test";
import assert from "node:assert/strict";
import { createDraftService, prepareDraftDocument, isDraftRevisionConflict } from "../../src/site-studio/drafts/draft-service.js";
import { SERENE_STUDIO_MANIFEST } from "../../src/site-studio/packages/serene-studio/manifest.js";
import { SERENE_STUDIO_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/serene-studio/default-document.js";

const sample = () => JSON.parse(JSON.stringify(SERENE_STUDIO_DEFAULT_DOCUMENT));

test("draft preparation validates and detaches the document", () => {
  const source = sample();
  const prepared = prepareDraftDocument(source, SERENE_STUDIO_MANIFEST);
  assert.equal(prepared.ok, true);
  assert.notEqual(prepared.document, source);
  assert.notEqual(prepared.document.sections, source.sections);
  prepared.document.site.title = "Changed snapshot";
  assert.notEqual(source.site.title, "Changed snapshot");
});

test("draft preparation rejects package-invalid documents", () => {
  const source = sample();
  source.sections[0].props.brandName = "";
  const prepared = prepareDraftDocument(source, SERENE_STUDIO_MANIFEST);
  assert.equal(prepared.ok, false);
  assert.ok(prepared.issues.length > 0);
});

test("draft preparation rejects non-JSON values before serialization", () => {
  const source = sample();
  source.metadata = { callback: () => "not data" };
  const prepared = prepareDraftDocument(source, SERENE_STUDIO_MANIFEST);
  assert.equal(prepared.ok, false);
  assert.equal(prepared.issues[0].code, "non_json_value");
});

test("draft preparation rejects circular references", () => {
  const source = sample();
  source.metadata = {};
  source.metadata.self = source.metadata;
  const prepared = prepareDraftDocument(source, SERENE_STUDIO_MANIFEST);
  assert.equal(prepared.ok, false);
  assert.equal(prepared.issues[0].code, "circular_value");
});

test("draft service refuses to construct without an explicit adapter", () => {
  assert.throws(() => createDraftService(null, SERENE_STUDIO_MANIFEST), /adapter/);
});

test("draft service validates before calling its adapter and forwards a detached snapshot", async () => {
  let calls = 0;
  let received;
  const adapter = {
    async loadDraft() { return null; },
    async saveDraft(input) { calls += 1; received = input; return { draftId: input.draftId, revision: input.revision + 1, packageId: input.packageId, packageVersion: input.packageVersion, schemaVersion: input.schemaVersion }; }
  };
  const service = createDraftService(adapter, SERENE_STUDIO_MANIFEST);
  const invalid = sample();
  invalid.sections[0].props.brandName = "";
  const rejected = await service.saveDraft({ draftId: "draft_1", revision: 1, document: invalid });
  assert.equal(rejected.ok, false);
  assert.equal(calls, 0);

  const source = sample();
  const saved = await service.saveDraft({ draftId: "draft_1", revision: 1, document: source });
  assert.equal(saved.ok, true);
  assert.equal(saved.revision, 2);
  assert.notEqual(received.document, source);
  assert.equal(received.packageId, SERENE_STUDIO_MANIFEST.packageId);
  assert.equal(received.packageVersion, SERENE_STUDIO_MANIFEST.packageVersion);
  assert.equal(received.schemaVersion, SERENE_STUDIO_MANIFEST.documentSchemaVersion);
});

test("draft service validates and detaches loaded documents", async () => {
  const stored = sample();
  const service = createDraftService({
    async loadDraft(draftId) { return draftId === "missing" ? null : { draftId, revision: 4, packageId: SERENE_STUDIO_MANIFEST.packageId, packageVersion: SERENE_STUDIO_MANIFEST.packageVersion, schemaVersion: SERENE_STUDIO_MANIFEST.documentSchemaVersion, document: stored }; },
    async saveDraft() { throw new Error("not used"); }
  }, SERENE_STUDIO_MANIFEST);
  const loaded = await service.loadDraft("draft_2");
  assert.equal(loaded.revision, 4);
  assert.notEqual(loaded.document, stored);
  assert.equal(await service.loadDraft("missing"), null);
});

test("draft service rejects invalid stored documents and malformed adapter envelopes", async () => {
  const invalid = sample();
  invalid.sections[0].props.brandName = "";
  const service = createDraftService({
    async loadDraft() { return { draftId: "draft_3", revision: 1, packageId: SERENE_STUDIO_MANIFEST.packageId, packageVersion: SERENE_STUDIO_MANIFEST.packageVersion, schemaVersion: SERENE_STUDIO_MANIFEST.documentSchemaVersion, document: invalid }; },
    async saveDraft() { return {}; }
  }, SERENE_STUDIO_MANIFEST);
  await assert.rejects(() => service.loadDraft("draft_3"), /failed package validation/);
});


test("draft service rejects a package identity mismatch on load", async () => {
  const service = createDraftService({
    async loadDraft() { return { draftId: "draft_pkg", revision: 1, packageId: "tpl_other", packageVersion: "1.0.0", schemaVersion: 1, document: sample() }; },
    async saveDraft() { throw new Error("not used"); }
  }, SERENE_STUDIO_MANIFEST);
  await assert.rejects(() => service.loadDraft("draft_pkg"), /package identity/);
});

test("draft service rejects non-consecutive save revisions", async () => {
  const service = createDraftService({
    async loadDraft() { return null; },
    async saveDraft(input) { return { draftId: input.draftId, revision: input.revision + 2, packageId: input.packageId, packageVersion: input.packageVersion, schemaVersion: input.schemaVersion }; }
  }, SERENE_STUDIO_MANIFEST);
  await assert.rejects(() => service.saveDraft({ draftId: "draft_revision", revision: 3, document: sample() }), /non-consecutive revision/);
});

test("draft revision conflict detector recognizes only the stable save conflict", () => {
  assert.equal(isDraftRevisionConflict({ code: "40001", message: "site_draft_revision_conflict" }), true);
  assert.equal(isDraftRevisionConflict({ code: "40001", message: "site_publish_revision_conflict" }), false);
  assert.equal(isDraftRevisionConflict({ code: "23505", message: "site_draft_revision_conflict" }), false);
});


test("draft service preserves authorization failures instead of treating them as no draft", async () => {
  const denied = Object.assign(new Error("site_operation_not_authorized"), { code: "42501" });
  const service = createDraftService({
    async loadDraft() { throw denied; },
    async saveDraft() { throw new Error("not used"); }
  }, SERENE_STUDIO_MANIFEST);
  await assert.rejects(() => service.loadDraft("site_draft_denied"), (error) => error === denied);
});

test("draft service preserves document validation failures from the save adapter", async () => {
  const invalid = Object.assign(new Error("site_document_invalid"), { code: "22023" });
  let calls = 0;
  const service = createDraftService({
    async loadDraft() { return null; },
    async saveDraft() { calls += 1; throw invalid; }
  }, SERENE_STUDIO_MANIFEST);
  await assert.rejects(() => service.saveDraft({ draftId: "site_draft_invalid", revision: 0, document: sample() }), (error) => error === invalid);
  assert.equal(calls, 1);
});

test("draft service does not retry a stale revision conflict", async () => {
  const conflict = Object.assign(new Error("site_draft_revision_conflict"), { code: "40001" });
  let calls = 0;
  const service = createDraftService({
    async loadDraft() { return null; },
    async saveDraft() { calls += 1; throw conflict; }
  }, SERENE_STUDIO_MANIFEST);
  await assert.rejects(() => service.saveDraft({ draftId: "site_draft_stale", revision: 2, document: sample() }), (error) => error === conflict);
  assert.equal(calls, 1);
  assert.equal(isDraftRevisionConflict(conflict), true);
});

test("draft service rejects save responses with mismatched package identity", async () => {
  const service = createDraftService({
    async loadDraft() { return null; },
    async saveDraft(input) {
      return {
        draftId: input.draftId,
        revision: input.revision + 1,
        packageId: "tpl_untrusted",
        packageVersion: input.packageVersion,
        schemaVersion: input.schemaVersion
      };
    }
  }, SERENE_STUDIO_MANIFEST);
  await assert.rejects(() => service.saveDraft({ draftId: "site_draft_wrong_package", revision: 0, document: sample() }), /package identity/);
});

test("draft service rejects a server-returned document that differs from package schema", async () => {
  const invalid = sample();
  invalid.sections[0].props.unexpected = "not allowed";
  const service = createDraftService({
    async loadDraft() { return null; },
    async saveDraft(input) {
      return {
        draftId: input.draftId,
        revision: input.revision + 1,
        packageId: input.packageId,
        packageVersion: input.packageVersion,
        schemaVersion: input.schemaVersion,
        document: invalid
      };
    }
  }, SERENE_STUDIO_MANIFEST);
  await assert.rejects(() => service.saveDraft({ draftId: "site_draft_invalid_return", revision: 0, document: sample() }), /failed package validation/);
});
