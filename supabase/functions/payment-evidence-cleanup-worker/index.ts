import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

type RecoveryJob = {
  upload_id: string;
  object_path: string;
  upload_status: string;
};

function constantTimeEqual(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  let difference = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index++) {
    difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  }
  return difference === 0;
}

async function paymentEvidenceObjectExists(
  admin: ReturnType<typeof createClient>,
  objectPath: string,
): Promise<boolean> {
  const separator = objectPath.lastIndexOf("/");
  const directory = separator < 0 ? "" : objectPath.slice(0, separator);
  const fileName = objectPath.slice(separator + 1);
  if (!fileName) throw new Error("Invalid object path");

  const { data, error } = await admin.storage
    .from("payment-evidence")
    .list(directory, { search: fileName, limit: 10 });
  if (error) throw error;
  return (data ?? []).some((entry) => entry.name === fileName);
}

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return json(405, { error: "Method not allowed." });
  }

  const expectedToken = Deno.env.get("PAYMENT_EVIDENCE_CLEANUP_TOKEN") ?? "";
  const suppliedToken = req.headers.get("x-payment-evidence-cleanup-token") ?? "";
  if (expectedToken.length < 32 || !constantTimeEqual(suppliedToken, expectedToken)) {
    return json(401, { error: "Unauthorized." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("payment_evidence_cleanup_worker_configuration_missing");
    return json(503, { error: "Worker configuration is incomplete." });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    // Stale pending intents are never swept automatically. An operator must
    // explicitly attest that the Storage request is no longer in flight.
    const recoveryUploadId = req.headers.get("x-payment-evidence-upload-recovery-id") ?? "";
    if (recoveryUploadId) {
      const confirmedNoRequestInFlight = req.headers.get("x-confirm-no-request-in-flight") === "true";
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(recoveryUploadId) ||
          !confirmedNoRequestInFlight) {
        return json(400, { error: "A valid upload ID and explicit no-request-in-flight confirmation are required." });
      }
      const { data: resolved, error: resolveError } = await admin.rpc(
        "resolve_abandoned_payment_evidence_upload",
        { p_upload_id: recoveryUploadId, p_confirm_no_request_in_flight: true },
      );
      if (resolveError || resolved !== true) {
        console.error("payment_evidence_stale_intent_resolution_failed");
        return json(409, { error: "The upload intent could not be safely resolved. Check its age and account-deletion state." });
      }
      return json(200, { ok: true, resolved_upload_id: recoveryUploadId });
    }
  
      const { data, error } = await admin.rpc("list_payment_evidence_upload_recovery_queue", {
        p_limit: 25,
      });
      if (error) {
        console.error("payment_evidence_cleanup_queue_failed");
        return json(503, { error: "Could not load the cleanup queue." });
      }
  
      if (!Array.isArray(data)) {
        console.error("payment_evidence_cleanup_queue_invalid");
        return json(503, { error: "Cleanup queue returned an invalid response." });
      }
  
      let removed = 0;
      let deferred = 0;
      let failed = 0;
  
      for (const candidate of data as RecoveryJob[]) {
        if (
          !candidate ||
          typeof candidate.upload_id !== "string" ||
          typeof candidate.object_path !== "string" ||
          candidate.upload_status !== "cleanup_pending" ||
          candidate.object_path.length < 1 ||
          candidate.object_path.startsWith("/") ||
          candidate.object_path.includes("..") ||
          candidate.object_path.includes("\\")
        ) {
          failed++;
          console.error("payment_evidence_cleanup_invalid_job");
          continue;
        }
  
        let objectPresent: boolean;
        try {
          objectPresent = await paymentEvidenceObjectExists(admin, candidate.object_path);
        } catch {
          const { error: deferError } = await admin.rpc("defer_payment_evidence_upload_cleanup", {
            p_upload_id: candidate.upload_id,
            p_failure_code: "storage_lookup_failed",
          });
          failed++;
          if (deferError) console.error("payment_evidence_cleanup_retry_state_failed");
          console.error("payment_evidence_cleanup_storage_lookup_failed");
          continue;
        }
  
        if (objectPresent) {
          const { error: removeError } = await admin.storage
            .from("payment-evidence")
            .remove([candidate.object_path]);
  
          if (removeError) {
            // A concurrent account-deletion cleanup may have removed the same
            // object. Confirm absence before deciding this is a retryable error.
            try {
              objectPresent = await paymentEvidenceObjectExists(admin, candidate.object_path);
            } catch {
              objectPresent = true;
            }
            if (objectPresent) {
              const { error: deferError } = await admin.rpc("defer_payment_evidence_upload_cleanup", {
                p_upload_id: candidate.upload_id,
                p_failure_code: "storage_remove_failed",
              });
              failed++;
              if (deferError) console.error("payment_evidence_cleanup_retry_state_failed");
              console.error("payment_evidence_cleanup_storage_remove_failed");
              continue;
            }
          }
        }
  
        const { data: confirmed, error: confirmError } = await admin.rpc(
          "confirm_payment_evidence_upload_cleanup",
          { p_upload_id: candidate.upload_id },
        );
  
        if (confirmError) {
          const { error: deferError } = await admin.rpc("defer_payment_evidence_upload_cleanup", {
            p_upload_id: candidate.upload_id,
            p_failure_code: "cleanup_confirmation_failed",
          });
          failed++;
          if (deferError) console.error("payment_evidence_cleanup_retry_state_failed");
          console.error("payment_evidence_cleanup_confirmation_failed");
          continue;
        }
  
        if (confirmed === true) removed++;
        else deferred++;
      }
  
      const { data: staleIntents, error: staleIntentError } = await admin.rpc(
        "list_stale_payment_evidence_upload_intents",
        { p_limit: 25 },
      );
      if (staleIntentError || !Array.isArray(staleIntents)) {
        console.error("payment_evidence_stale_intent_inventory_failed");
        return json(503, { error: "Cleanup completed, but stale upload intents could not be inventoried." });
      }
  
      return json(200, {
        ok: failed === 0,
        scanned: data.length,
        removed,
        deferred_to_account_deletion: deferred,
        failed,
        stale_pending_intents: staleIntents.map((intent: { upload_id: string; created_at: string }) => ({
          upload_id: intent.upload_id,
          created_at: intent.created_at,
        })),
      });
  } catch {
    console.error("payment_evidence_cleanup_worker_failed");
    return json(500, { error: "Cleanup worker failed." });
  }
});
