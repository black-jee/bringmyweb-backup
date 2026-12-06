import {fenceUncertainPut} from './uncertain-put-fence.mjs';
const KEY=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/ast_r2_[A-Za-z0-9_-]{8,58}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const TYPE='application/octet-stream';
// Only the trusted cleanup route may construct this adapter after a durable claim.
export function createFenceAdapter(bucket,enabled=false) {
  return {
    async putMarker(key,claim) {
      if(!enabled || !KEY.test(key) || !UUID.test(claim))return false;
      const result=await bucket.put(key,new Uint8Array(0),{httpMetadata:{contentType:TYPE,cacheControl:'private, no-store'},customMetadata:{r2FenceClaim:claim}});
      return result?.size===0 && result.httpMetadata?.contentType===TYPE && result.customMetadata?.r2FenceClaim===claim;
    },
    async headMarker(key) {
      if(!enabled || !KEY.test(key))return null;
      const result=await bucket.head(key);
      return result ? {size:result.size,contentType:result.httpMetadata?.contentType,claim:result.customMetadata?.r2FenceClaim} : null;
    }
  };
}
export async function recoverReservedR2({enabled,projectId,assetId,backend,bucket}) {
  if(enabled!==true || !KEY.test(projectId+'/'+assetId))return false;
  try {
    const claim=await backend.claimFence(projectId,assetId);
    if(typeof claim!=='string'||!UUID.test(claim))return false;
    const adapter=createFenceAdapter(bucket,true);
    return await fenceUncertainPut({enabled:true,projectId,assetId,claim,reserveWrite:backend.reserveWrite,reserveRead:backend.reserveRead,finalize:backend.finalizeFence,...adapter});
  } catch {return false;}
}
