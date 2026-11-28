import test from "node:test";
import assert from "node:assert/strict";
import { restoreAuthSession } from "../../src/site-studio/auth/session-restore.js";

test("restores an available session without waiting for the timeout", async () => {
  const result = { data: { session: { user: { id: "preview-user" } } }, error: null };
  assert.equal(await restoreAuthSession(() => Promise.resolve(result), { timeoutMs: 50 }), result);
});

test("fails with a typed timeout when the auth session restore stalls", async () => {
  await assert.rejects(
    restoreAuthSession(() => new Promise(() => {}), { timeoutMs: 10 }),
    (error) => error.name === "AuthSessionTimeoutError"
  );
});

test("clears its timeout after a successful restore", async () => {
  const result = await restoreAuthSession(() => Promise.resolve("ready"), { timeoutMs: 50 });
  assert.equal(result, "ready");
});
