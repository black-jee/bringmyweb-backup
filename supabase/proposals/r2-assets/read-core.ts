// REVIEW ONLY. Not a deployed HTTP endpoint.
import { matchesAllowedImageSignature } from "../../functions/_shared/site-asset-content.ts";
import { MAX_R2_IMAGE_BYTES } from "./upload-core.ts";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ASSET = /^ast_[A-Za-z0-9_-]{4,64}$/;
type Metadata = {state:"stored"|"reserved"|"quarantined";bytes:number};
type Image = {bytes:Uint8Array;mime:string};
export interface ReadDependencies {
  enabled:boolean;
  // Public: verify current entitlement, publication and exact asset reference.
  // Owner: verify live session, active account and project ownership.
  // These checks must be performed server-side, not from caller claims.
  authorize(projectId:string,assetId:string):Promise<boolean>;
  lookup(projectId:string,assetId:string):Promise<Metadata|null>;
  reserveRead(projectId:string):Promise<boolean>;
  // Exactly one bounded GET; no automatic retry, redirects or public URL.
  getOnce(key:string,maxBytes:number):Promise<Image|null>;
}
export async function readSiteImage(projectId:string,assetId:string,deps:ReadDependencies):Promise<Response>{
  const headers = {"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"cross-origin"};
  const fail=(status:number,code:string)=>new Response(code,{status,headers:{...headers,"Content-Type":"text/plain; charset=utf-8"}});
  if(!deps.enabled)return fail(503,"asset_delivery_not_released");
  if(!UUID.test(projectId)||!ASSET.test(assetId))return fail(400,"invalid_asset_reference");
  try{
    if(!await deps.authorize(projectId,assetId))return fail(404,"asset_not_available");
    const record=await deps.lookup(projectId,assetId);
    if(!record||record.state!=="stored"||!Number.isSafeInteger(record.bytes)||record.bytes<1||record.bytes>MAX_R2_IMAGE_BYTES)return fail(404,"asset_not_available");
    if(!await deps.reserveRead(projectId))return fail(429,"asset_budget_exceeded");
    const object=await deps.getOnce(projectId+"/"+assetId,record.bytes);
    if(!object||!(object.bytes instanceof Uint8Array)||object.bytes.byteLength!==record.bytes)return fail(404,"asset_not_available");
    const mime=object.mime.toLowerCase().split(";")[0].trim();
    if(!matchesAllowedImageSignature(object.bytes.slice(0,32),mime))return fail(415,"invalid_image_type");
    // Recheck access after storage latency to narrow expiry/revocation races.
    if(!await deps.authorize(projectId,assetId))return fail(404,"asset_not_available");
    return new Response(Uint8Array.from(object.bytes),{status:200,headers:{...headers,"Content-Type":mime,"Content-Length":String(object.bytes.byteLength)}});
  }catch{return fail(503,"asset_delivery_unavailable");}
}
