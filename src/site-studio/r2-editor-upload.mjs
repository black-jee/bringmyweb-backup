const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TYPES=new Set(['image/jpeg','image/png','image/webp','image/avif']);
const MAX=3*1024*1024;
// Preview-only caller supplies a trusted endpoint and a lease bound to the
// currently open project. Never retry or fall back after attempting a PUT.
export async function uploadScopedR2Image({endpoint,owner,projectId,lease,file,getSession,upload,randomUUID}) {
  if(!endpoint || !UUID.test(projectId) || !owner || !lease?.isCurrent())throw Error('Secure image upload is not available for this website.');
  if(!(file instanceof Blob)||!TYPES.has(file.type)||file.size<1||file.size>MAX)throw Error('The optimized image must be 3 MiB or smaller.');
  const session=await getSession();
  if(!lease.isCurrent()||session?.user?.id!==owner||typeof session?.access_token!=='string'||session.access_token.length>8192||!/^[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+$/.test(session.access_token))throw Error('Sign in again before uploading an image.');
  const id=randomUUID();
  if(!UUID.test(id))throw Error('Secure image identifier could not be created.');
  const assetId='ast_r2_'+id.replace(/-/g,'');
  if(!lease.isCurrent())throw Error('Image preview has changed.');
  const receipt=await upload({endpoint,accessToken:session.access_token,projectId,assetId,file,signal:lease.signal});
  if(receipt?.assetId!==assetId)throw Error('Image upload status is uncertain. Do not retry automatically.');
  if(!lease.isCurrent())throw Error('The upload finished after the website changed. Reopen your website before continuing.');
  return {assetId,publicUrl:lease.add(file)};
}
