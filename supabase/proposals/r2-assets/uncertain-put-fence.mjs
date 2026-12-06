const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ASSET=/^ast_r2_[A-Za-z0-9_-]{8,58}$/;
const markerType='application/octet-stream';
// REVIEW ONLY. A permanent zero-byte marker is a storage fence, not absence.
// Only an existing deletion job and durable fence claim can authorize this.
// Never delete these markers or configure a lifecycle expiration for them.
export async function fenceUncertainPut({projectId,assetId,claim,enabled=false,reserveWrite,putMarker,reserveRead,headMarker,finalize}) {
  if(!enabled || !UUID.test(projectId) || !ASSET.test(assetId) || !UUID.test(claim))return false;
  const key=projectId+'/'+assetId;
  try {
    if(await reserveWrite()!==true)return false;
    // Unconditional replacement; any late conditional image PUT must fail.
    // A lost acknowledgement is not a receipt; retry only by an explicit job.
    if(await putMarker(key,claim)!==true)return false;
    if(await reserveRead()!==true)return false;
    const marker=await headMarker(key);
    if(marker?.size!==0 || marker.contentType!==markerType || marker.claim!==claim)return false;
    return await finalize(projectId,assetId,claim)===true;
  } catch { return false; }
}
