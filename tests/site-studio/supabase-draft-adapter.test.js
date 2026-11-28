import test from "node:test";
import assert from "node:assert/strict";
import { createSupabaseDraftAdapter } from "../../src/site-studio/drafts/supabase-draft-adapter.js";

const row = (draftId = "site_draft_1") => ({
  site_draft_id: draftId,
  revision: 3,
  package_id: "tpl_serene_studio_v1",
  package_version: "1.0.0",
  schema_version: 1,
  document: { site: {}, sections: [], registration: {} }
});

test("load maps exactly one authorized RPC row to the draft envelope", async () => {
  let call;
  const adapter = createSupabaseDraftAdapter({
    async rpc(name, args) { call = { name, args }; return { data: [row()], error: null }; }
  });
  const draft = await adapter.loadDraft("site_draft_1");
  assert.equal(call.name, "load_site_draft");
  assert.deepEqual(call.args, { p_site_draft_id: "site_draft_1" });
  assert.equal(draft.draftId, "site_draft_1");
  assert.equal(draft.revision, 3);
  assert.equal(draft.packageId, "tpl_serene_studio_v1");
});

test("load maps zero rows to null only when the RPC succeeds", async () => {
  const adapter = createSupabaseDraftAdapter({
    async rpc() { return { data: [], error: null }; }
  });
  assert.equal(await adapter.loadDraft("site_draft_empty"), null);
});

test("load preserves authorization and transport errors instead of returning null", async () => {
  const denied = Object.assign(new Error("site_operation_not_authorized"), { code: "42501" });
  const adapter = createSupabaseDraftAdapter({
    async rpc() { return { data: null, error: denied }; }
  });
  await assert.rejects(() => adapter.loadDraft("site_draft_denied"), (error) => error === denied);
});

test("load rejects malformed, duplicate and cross-draft rows", async () => {
  const malformed = createSupabaseDraftAdapter({
    async rpc() { return { data: {}, error: null }; }
  });
  await assert.rejects(() => malformed.loadDraft("site_draft_1"), /array/);

  const duplicate = createSupabaseDraftAdapter({
    async rpc() { return { data: [row(), row()], error: null }; }
  });
  await assert.rejects(() => duplicate.loadDraft("site_draft_1"), /more than one/);

  const crossDraft = createSupabaseDraftAdapter({
    async rpc() { return { data: [row("site_draft_other")], error: null }; }
  });
  await assert.rejects(() => crossDraft.loadDraft("site_draft_1"), /different site draft/);
});

test("save sends only the six frozen RPC arguments and maps committed revision", async () => {
  let call;
  const input = {
    draftId: "site_draft_1",
    revision: 2,
    packageId: "tpl_serene_studio_v1",
    packageVersion: "1.0.0",
    schemaVersion: 1,
    document: { site: {}, sections: [], registration: {} }
  };
  const adapter = createSupabaseDraftAdapter({
    async rpc(name, args) { call = { name, args }; return { data: 3, error: null }; }
  });
  const result = await adapter.saveDraft(input);
  assert.equal(call.name, "save_site_draft");
  assert.deepEqual(call.args, {
    p_site_draft_id: "site_draft_1",
    p_expected_revision: 2,
    p_package_id: "tpl_serene_studio_v1",
    p_package_version: "1.0.0",
    p_schema_version: 1,
    p_document: input.document
  });
  assert.equal(result.revision, 3);
  assert.equal(result.document, input.document);
});

test("save preserves stale revision conflicts and never retries", async () => {
  const conflict = Object.assign(new Error("site_draft_revision_conflict"), { code: "40001" });
  let calls = 0;
  const adapter = createSupabaseDraftAdapter({
    async rpc() { calls += 1; return { data: null, error: conflict }; }
  });
  await assert.rejects(() => adapter.saveDraft({
    draftId: "site_draft_1", revision: 2, packageId: "tpl_serene_studio_v1",
    packageVersion: "1.0.0", schemaVersion: 1, document: {}
  }), (error) => error === conflict);
  assert.equal(calls, 1);
});

test("save rejects malformed and non-consecutive committed revisions", async () => {
  const invalid = createSupabaseDraftAdapter({
    async rpc() { return { data: "not-a-revision", error: null }; }
  });
  await assert.rejects(() => invalid.saveDraft({
    draftId: "site_draft_1", revision: 0, packageId: "tpl_serene_studio_v1",
    packageVersion: "1.0.0", schemaVersion: 1, document: {}
  }), /committed revision/);

  const skipped = createSupabaseDraftAdapter({
    async rpc() { return { data: 2, error: null }; }
  });
  await assert.rejects(() => skipped.saveDraft({
    draftId: "site_draft_1", revision: 0, packageId: "tpl_serene_studio_v1",
    packageVersion: "1.0.0", schemaVersion: 1, document: {}
  }), /non-consecutive/);
});
