// Preview upload entrypoint. Read, public delivery and cleanup remain disabled
// until their authorization and lifecycle integrations are complete.
import {createTestingR2Backend} from "./supabase-adapter.ts";
import {createPrivateR2Adapter} from "./worker-adapter.js";
import {storeSiteImage,MAX_R2_IMAGE_BYTES} from "./upload-core.ts";
type Env={R2_UPLOAD_ENABLED?:string;SUPABASE_PUBLIC_KEY:string;SUPABASE_SERVICE_KEY:string;ASSETS:Parameters<typeof createPrivateR2Adapter>[0]};
const route=/^\/v1\/assets\/([0-9a-f-]{36})\/(ast_[A-Za-z0-9_-]{4,64})$/;
const response=(status:number,code:string)=>Response.json({code},{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
async function boundedBody(request:Request):Promise<Uint8Array|null>{
 const length=request.headers.get("content-length");
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_R2_IMAGE_BYTES||Number(length)<1))return null;
 if(!request.body)return null;
 const reader=request.body.getReader();
 const bytes=new Uint8Array(MAX_R2_IMAGE_BYTES);
 let offset=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.length>bytes.length){await reader.cancel();return null;}bytes.set(value,offset);offset+=value.length;}}
 finally{reader.releaseLock();}
 return offset>0&&(length===null||Number(length)===offset)?bytes.slice(0,offset):null;
}
export default {async fetch(request:Request,env:Env):Promise<Response>{
 const match=new URL(request.url).pathname.match(route);
 if(!match||request.method!=="PUT")return response(404,"not_found");
 if(env.R2_UPLOAD_ENABLED!=="true")return response(503,"r2_upload_not_released");
 const token=request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_.-]+)$/)?.[1];
 if(!token)return response(401,"authentication_required");
 try{
  const backend=createTestingR2Backend({publicKey:env.SUPABASE_PUBLIC_KEY,serviceKey:env.SUPABASE_SERVICE_KEY});
  const owner=await backend.verifiedOwner(token);
  if(!owner)return response(401,"authentication_required");
  const bytes=await boundedBody(request);
  if(!bytes)return response(400,"invalid_image_size");
  const adapter=createPrivateR2Adapter(env.ASSETS,{enabled:true});
  const result=await storeSiteImage({projectId:match[1],assetId:match[2],mime:request.headers.get("content-type")??"",bytes},{enabled:true,verifiedOwner:async()=>owner,reserve:backend.reserve,putOnce:adapter.putOnce,markStored:backend.markStored});
  return response(result.status,result.code);
 }catch{return response(503,"storage_unavailable");}
}};
