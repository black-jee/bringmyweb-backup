import {isR2AssetId, fetchOwnerR2Image} from './r2-read-client.js';
import {resolveScopedR2Images} from './r2-image-scope.mjs';
import {previewR2Endpoint} from './r2-mixed-assets.mjs';
// A card is a lightweight preview, not a full editor. Limit each card to four
// private images, with no shared Blob cache. Missing R2 images use placeholders.
export async function loadR2Thumbnail({endpoint, owner, projectId, assetIds, lease, getSession, readImage=fetchOwnerR2Image}) {
  if (!lease?.isCurrent()) throw Error('Preview changed.');
  const ids=[...new Set(assetIds.filter(isR2AssetId))].slice(0,4);
  if (!endpoint || !ids.length) return {};
  try {
    const session=await getSession();
    if (!lease.isCurrent() || !owner || session?.user?.id!==owner || typeof session.access_token!=='string') throw Error('Preview session changed.');
    return await resolveScopedR2Images({lease,assetIds:ids,readImage:(assetId,signal)=>readImage({endpoint,projectId,assetId,accessToken:session.access_token,signal})});
  } catch(error) { lease.dispose(); throw error; }
}
// Hosted builds cannot accidentally activate the Preview storage lane in Production.
export function assertR2BuildConfig({environment,supabaseUrl,privateDelivery,readFlag,uploadFlag,endpoint}) {
  for(const value of [readFlag,uploadFlag]) if(value!==undefined && value!=='' && !['true','false'].includes(value))throw Error('Invalid R2 release flag.');
  if(uploadFlag==='true' && readFlag!=='true')throw Error('R2 upload requires read delivery.');
  if(readFlag==='true' && !previewR2Endpoint({enabled:true,environment,supabaseUrl,privateDelivery,endpoint}))throw Error('R2 requires the approved private Testing001 Preview endpoint.');
}
