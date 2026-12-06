// REVIEW ONLY: server-side upload orchestration, not a deployed endpoint.
// Dependencies must be bound to a verified Supabase session, the service-only
// quota RPC, and a private R2 bucket. Never expose bucket credentials to clients.
import { matchesAllowedImageSignature } from "../../functions/_shared/site-asset-content.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ASSET = /^ast_[A-Za-z0-9_-]{8,80}$/;
export const MAX_R2_IMAGE_BYTES = 3 * 1024 * 1024;

export interface UploadDependencies {
  enabled: boolean;
  verifiedOwner(): Promise<string | null>;
  reserve(input: {ownerId:string; projectId:string; assetId:string; bytes:number}): Promise<boolean>;
  // Must execute exactly one conditional PUT, with automatic retries disabled.
  // A false result or exception is ambiguous until reconciled.
  putOnce(key:string, bytes:Uint8Array, mime:string): Promise<boolean>;
  markStored(projectId:string,assetId:string): Promise<boolean>;
}

export async function storeSiteImage(
  input: {projectId:string;assetId:string;mime:string;bytes:Uint8Array},
  deps: UploadDependencies
): Promise<{status:number;code:string}> {
  if (!deps.enabled) return {status:503,code:"r2_upload_not_released"};
  let ownerId: string | null;
  try { ownerId = await deps.verifiedOwner(); }
  catch { return {status:503,code:"authentication_unavailable"}; }
  if (!ownerId || !UUID.test(ownerId)) return {status:401,code:"authentication_required"};
  if (!UUID.test(input.projectId) || !ASSET.test(input.assetId) ||
      !(input.bytes instanceof Uint8Array) || input.bytes.byteLength < 1 ||
      input.bytes.byteLength > MAX_R2_IMAGE_BYTES) return {status:400,code:"invalid_image"};
  const mime = input.mime.toLowerCase().split(";")[0].trim();
  if (!matchesAllowedImageSignature(input.bytes.slice(0,32),mime))
    return {status:415,code:"invalid_image_type"};
  try {
    if (!await deps.reserve({ownerId,projectId:input.projectId,assetId:input.assetId,bytes:input.bytes.byteLength}))
      return {status:409,code:"upload_not_authorized_or_budget_exhausted"};
  } catch { return {status:503,code:"reservation_unavailable"}; }
  // Retain reservations on all uncertain outcomes; no automatic retries,
  // releases or fallback uploads. Only a reconciliation worker may resolve them.
  try {
    if (!await deps.putOnce(input.projectId+"/"+input.assetId,input.bytes,mime))
      return {status:503,code:"upload_reconciliation_required"};
    if (!await deps.markStored(input.projectId,input.assetId))
      return {status:503,code:"upload_reconciliation_required"};
    return {status:201,code:"stored"};
  } catch { return {status:503,code:"upload_reconciliation_required"}; }
}
