import { completeAccountDeletion, resumeAccountDeletion } from "./account-deletion.ts";
import { hasRecentInteractiveSignIn } from "./recent-sign-in.ts";

function assertEquals(actual: unknown, expected: unknown, message = "Values differ") {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${message}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

async function assertRejects(action: () => Promise<unknown>, messagePart: string) {
  try {
    await action();
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes(messagePart)) {
      throw new Error(`Expected rejection containing "${messagePart}"`);
    }
    return;
  }
  throw new Error("Expected the operation to reject");
}

function makeAdmin(options: {
  paths?: unknown;
  siteAssetPaths?: unknown;
  storageError?: boolean;
  siteAssetStorageError?: boolean;
  sitePrivateAssetStorageError?: boolean;
  completionError?: boolean;
  markError?: boolean;
  deleteError?: boolean;
  remainingUser?: boolean;
  preparedError?: boolean;
  preparedErrorMessage?: string;
  resumeManifest?: unknown;
  resumeError?: boolean;
} = {}) {
  const calls: string[] = [];
  const admin = {
    rpc: async (name: string, args: { p_user_id: string }) => {
      calls.push(`rpc:${name}:${args.p_user_id}`);
      if (name === "prepare_account_deletion") {
        return {
          data: options.paths ?? ["organizer-a/proof.png"],
          error: options.preparedError ? { code: options.preparedErrorMessage ? "55000" : "P0002", message: options.preparedErrorMessage ?? "target account does not exist" } : null,
        };
      }
      if (name === "resume_account_deletion_storage") {
        return {
          data: options.resumeManifest ?? {
            payment_evidence_paths: ["organizer-a/proof.png"],
            site_asset_paths: ["project-a/hero.webp"],
          },
          error: options.resumeError ? { message: "resume failed" } : null,
        };
      }
      if (name === "prepare_site_asset_deletion") {
        return { data: options.siteAssetPaths ?? ["project-a/hero.webp"], error: null };
      }
      if (name === "mark_account_deletion_storage_cleanup_complete") {
        return { data: options.markError ? null : true, error: options.markError ? { message: "receipt failed" } : null };
      }
      if (name === "complete_account_deletion_storage") {
        return { data: true, error: options.completionError ? { message: "completion failed" } : null };
      }
      return { data: true, error: null };
    },
    storage: {
      from: (bucket: string) => ({
        remove: async (paths: string[]) => {
          calls.push(`storage:${bucket}:${paths.length}`);
          const failed = bucket === "payment-evidence"
            ? options.storageError
            : bucket === "site-studio-assets-private"
              ? options.sitePrivateAssetStorageError
              : options.siteAssetStorageError;
          return { error: failed ? { message: "storage unavailable" } : null };
        },
      }),
    },
    auth: {
      admin: {
        deleteUser: async (userId: string) => {
          calls.push(`auth:delete:${userId}`);
          return { error: options.deleteError ? { message: "delete failed" } : null };
        },
        getUserById: async (userId: string) => {
          calls.push(`auth:get:${userId}`);
          return {
            data: { user: options.remainingUser === false ? null : { id: userId } },
            error: options.remainingUser === false ? { status: 404, code: "user_not_found" } : null,
          };
        },
      },
    },
  };
  return { admin, calls };
}

Deno.test("account deletion removes both Storage buckets, then Auth, then clears the deletion-job lock", async () => {
  const { admin, calls } = makeAdmin();
  await completeAccountDeletion(admin, "user-a");
  assertEquals(calls, [
    "rpc:prepare_account_deletion:user-a",
    "rpc:prepare_site_asset_deletion:user-a",
    "storage:payment-evidence:1",
    "storage:site-studio-assets:1",
    "auth:delete:user-a",
    "rpc:mark_account_deletion_storage_cleanup_complete:user-a",
    "rpc:complete_account_deletion_storage:user-a",
  ]);
});

Deno.test("payment evidence Storage failure preserves the deletion job and does not delete Auth", async () => {
  const { admin, calls } = makeAdmin({ storageError: true });
  await assertRejects(() => completeAccountDeletion(admin, "user-a"), "can be retried");
  assertEquals(calls, [
    "rpc:prepare_account_deletion:user-a",
    "rpc:prepare_site_asset_deletion:user-a",
    "storage:payment-evidence:1",
  ]);
});

Deno.test("Site Studio asset Storage failure preserves the deletion job and does not delete Auth", async () => {
  const { admin, calls } = makeAdmin({ siteAssetStorageError: true });
  await assertRejects(() => completeAccountDeletion(admin, "user-a"), "can be retried");
  assertEquals(calls, [
    "rpc:prepare_account_deletion:user-a",
    "rpc:prepare_site_asset_deletion:user-a",
    "storage:payment-evidence:1",
    "storage:site-studio-assets:1",
  ]);
});

Deno.test("malformed Storage manifest fails closed for payment evidence before any deletion", async () => {
  const { admin, calls } = makeAdmin({ paths: ["valid/path.png", null] });
  await assertRejects(() => completeAccountDeletion(admin, "user-a"), "cleanup list");
  assertEquals(calls, ["rpc:prepare_account_deletion:user-a"]);
});

Deno.test("malformed Site Studio asset manifest fails closed before any Storage deletion", async () => {
  const { admin, calls } = makeAdmin({ siteAssetPaths: ["valid/path.webp", null] });
  await assertRejects(() => completeAccountDeletion(admin, "user-a"), "Site Studio asset cleanup list");
  assertEquals(calls, [
    "rpc:prepare_account_deletion:user-a",
    "rpc:prepare_site_asset_deletion:user-a",
  ]);
});

Deno.test("deletion-job cleanup failure is reported after Auth deletion", async () => {
  const { admin, calls } = makeAdmin({ completionError: true });
  await assertRejects(() => completeAccountDeletion(admin, "user-a"), "deletion-job cleanup is pending");
  assertEquals(calls, [
    "rpc:prepare_account_deletion:user-a",
    "rpc:prepare_site_asset_deletion:user-a",
    "storage:payment-evidence:1",
    "storage:site-studio-assets:1",
    "auth:delete:user-a",
    "rpc:mark_account_deletion_storage_cleanup_complete:user-a",
    "rpc:complete_account_deletion_storage:user-a",
  ]);
});


Deno.test("Storage receipt failure preserves the deletion barrier after Auth removal", async () => {
  const { admin, calls } = makeAdmin({ markError: true });
  await assertRejects(() => completeAccountDeletion(admin, "user-a"), "Storage cleanup could not be confirmed");
  assertEquals(calls.slice(-2), [
    "auth:delete:user-a",
    "rpc:mark_account_deletion_storage_cleanup_complete:user-a",
  ]);
});

Deno.test("Auth deletion failure is retryable while the identity still exists", async () => {
  const { admin, calls } = makeAdmin({ deleteError: true, remainingUser: true });
  await assertRejects(() => completeAccountDeletion(admin, "user-a"), "Auth deletion is pending");
  assertEquals(calls.slice(-2), ["auth:delete:user-a", "auth:get:user-a"]);
});

Deno.test("a concurrent retry treats an already-removed Auth identity as success", async () => {
  const { admin, calls } = makeAdmin({ deleteError: true, remainingUser: false });
  await completeAccountDeletion(admin, "user-a");
  assertEquals(calls.slice(-4), ["auth:delete:user-a", "auth:get:user-a", "rpc:mark_account_deletion_storage_cleanup_complete:user-a", "rpc:complete_account_deletion_storage:user-a"]);
});

Deno.test("retry after Auth removal resumes both persisted manifests without calling Auth again", async () => {
  const { admin, calls } = makeAdmin({
    preparedError: true,
    resumeManifest: {
      payment_evidence_paths: ["organizer-a/proof.png"],
      site_asset_paths: ["project-a/hero.webp"],
    },
  });
  await completeAccountDeletion(admin, "user-a");
  assertEquals(calls, [
    "rpc:prepare_account_deletion:user-a",
    "rpc:resume_account_deletion_storage:user-a",
    "storage:payment-evidence:1",
    "storage:site-studio-assets:1",
    "rpc:mark_account_deletion_storage_cleanup_complete:user-a",
    "rpc:complete_account_deletion_storage:user-a",
  ]);
});

Deno.test("operator recovery resumes an already-deleted account without attempting Auth deletion", async () => {
  const { admin, calls } = makeAdmin();
  await resumeAccountDeletion(admin, "user-a");
  assertEquals(calls, [
    "rpc:resume_account_deletion_storage:user-a",
    "storage:payment-evidence:1",
    "storage:site-studio-assets:1",
    "rpc:mark_account_deletion_storage_cleanup_complete:user-a",
    "rpc:complete_account_deletion_storage:user-a",
  ]);
  assertEquals(calls.some((call) => call.startsWith("auth:")), false);
});

Deno.test("operator recovery accepts an empty manifest and clears the barrier", async () => {
  const { admin, calls } = makeAdmin({
    resumeManifest: { payment_evidence_paths: [], site_asset_paths: [] },
  });
  await resumeAccountDeletion(admin, "user-a");
  assertEquals(calls, [
    "rpc:resume_account_deletion_storage:user-a",
    "rpc:mark_account_deletion_storage_cleanup_complete:user-a",
    "rpc:complete_account_deletion_storage:user-a",
  ]);
});

Deno.test("operator recovery fails closed if Auth identity still exists", async () => {
  const { admin, calls } = makeAdmin({ resumeError: true });
  await assertRejects(() => resumeAccountDeletion(admin, "user-a"), "recovery manifests");
  assertEquals(calls, ["rpc:resume_account_deletion_storage:user-a"]);
});

Deno.test("malformed resumed manifest fails closed before Storage deletion", async () => {
  const { admin, calls } = makeAdmin({
    preparedError: true,
    resumeManifest: { payment_evidence_paths: ["valid/path.png"], site_asset_paths: [null] },
  });
  await assertRejects(() => completeAccountDeletion(admin, "user-a"), "recovery manifests");
  assertEquals(calls, [
    "rpc:prepare_account_deletion:user-a",
    "rpc:resume_account_deletion_storage:user-a",
  ]);
});

Deno.test("large payment evidence manifests are removed in batches of at most 100", async () => {
  const paths = Array.from({ length: 205 }, (_, index) => `organizer-a/${index}.png`);
  const { admin, calls } = makeAdmin({ paths });
  await completeAccountDeletion(admin, "user-a");
  assertEquals(calls.filter((call) => call === "storage:payment-evidence:100" || call === "storage:payment-evidence:5"), [
    "storage:payment-evidence:100",
    "storage:payment-evidence:100",
    "storage:payment-evidence:5",
  ]);
});

Deno.test("large Site Studio asset manifests are removed in batches of at most 100", async () => {
  const siteAssetPaths = Array.from({ length: 205 }, (_, index) => `project-a/${index}.webp`);
  const { admin, calls } = makeAdmin({ siteAssetPaths });
  await completeAccountDeletion(admin, "user-a");
  assertEquals(calls.filter((call) => call.startsWith("storage:site-studio-assets:")), [
    "storage:site-studio-assets:100",
    "storage:site-studio-assets:100",
    "storage:site-studio-assets:5",
  ]);
});

Deno.test("private Preview Site Studio assets are removed from the separate private bucket", async () => {
  const { admin, calls } = makeAdmin({ siteAssetPaths: ["private:project-a/hero.webp"] });
  await completeAccountDeletion(admin, "user-a");
  assertEquals(calls, [
    "rpc:prepare_account_deletion:user-a",
    "rpc:prepare_site_asset_deletion:user-a",
    "storage:payment-evidence:1",
    "storage:site-studio-assets-private:1",
    "auth:delete:user-a",
    "rpc:mark_account_deletion_storage_cleanup_complete:user-a",
    "rpc:complete_account_deletion_storage:user-a",
  ]);
});

Deno.test("private bucket cleanup failure preserves the deletion job and does not delete Auth", async () => {
  const { admin, calls } = makeAdmin({
    siteAssetPaths: ["private:project-a/hero.webp"],
    sitePrivateAssetStorageError: true,
  });
  await assertRejects(() => completeAccountDeletion(admin, "user-a"), "Private Site Studio asset cleanup");
  assertEquals(calls, [
    "rpc:prepare_account_deletion:user-a",
    "rpc:prepare_site_asset_deletion:user-a",
    "storage:payment-evidence:1",
    "storage:site-studio-assets-private:1",
  ]);
});


Deno.test("open Site Studio provider payment blocks deletion without entering Auth-removal recovery", async () => {
  const { admin, calls } = makeAdmin({
    preparedError: true,
    preparedErrorMessage: "site_publishing_payment_pending",
  });
  await assertRejects(() => completeAccountDeletion(admin, "user-a"), "site_publishing_payment_pending");
  assertEquals(calls, ["rpc:prepare_account_deletion:user-a"]);
});

Deno.test("new payment-resolution barriers never enter deletion recovery", async () => {
  for (const message of ["site_upgrade_payment_pending", "site_payment_resolution_required_before_deletion"]) {
    const {admin,calls} = makeAdmin({preparedError:true,preparedErrorMessage:message});
    await assertRejects(() => completeAccountDeletion(admin,"user-a"),"site_publishing_payment_pending");
    assertEquals(calls,["rpc:prepare_account_deletion:user-a"]);
  }
});
Deno.test("unrelated preparation failure does not enter deletion recovery", async () => {
  const {admin,calls} = makeAdmin({preparedError:true,preparedErrorMessage:"platform owner accounts are protected"});
  await assertRejects(() => completeAccountDeletion(admin,"user-a"),"preparation could not be confirmed");
  assertEquals(calls,["rpc:prepare_account_deletion:user-a"]);
});
Deno.test("fresh interactive sign-in is required; token refresh cannot replace it", () => {
  const now = 1800000000;
  const base = {sub:"qa-user",role:"authenticated",is_anonymous:false,session_id:"00000000-0000-4000-8000-000000000001",iat:now};
  const token = (amr: unknown) => "header."+btoa(JSON.stringify({...base,amr})).replace(/=+$/,"")+".signature";
  assertEquals(hasRecentInteractiveSignIn(token([{method:"oauth",timestamp:now-30}]),"qa-user",now),true);
  assertEquals(hasRecentInteractiveSignIn(token([{method:"oauth",timestamp:now-601},{method:"token_refresh",timestamp:now}]),"qa-user",now),false);
  assertEquals(hasRecentInteractiveSignIn(token([{method:"totp",timestamp:now}]),"qa-user",now),false);
});

Deno.test("R2 cleanup failure preserves Auth identity and existing storage", async () => {
  const { admin, calls } = makeAdmin();
  await assertRejects(() => completeAccountDeletion(admin, "user-a", async () => { calls.push("r2:pending"); throw new Error("R2 cleanup pending"); }), "R2 cleanup pending");
  assertEquals(calls, ["rpc:prepare_account_deletion:user-a", "rpc:prepare_site_asset_deletion:user-a", "r2:pending"]);
});
Deno.test("R2 cleanup precedes Auth removal and storage completion", async () => {
  const { admin, calls } = makeAdmin();
  await completeAccountDeletion(admin, "user-a", async () => { calls.push("r2:confirmed"); });
  assertEquals(calls.indexOf("r2:confirmed") < calls.indexOf("auth:delete:user-a"), true);
});
Deno.test("operator recovery also requires confirmed R2 cleanup", async () => {
  const { admin, calls } = makeAdmin();
  await assertRejects(() => resumeAccountDeletion(admin, "user-a", async () => { throw new Error("R2 cleanup pending"); }), "R2 cleanup pending");
  assertEquals(calls, ["rpc:resume_account_deletion_storage:user-a"]);
});
