// Preview only. Each route stays independently disabled by default.
import {createTestingR2Backend} from "./supabase-adapter.ts";
import {createPrivateR2Adapter} from "./worker-adapter.js";
import {storeSiteImage,MAX_R2_IMAGE_BYTES} from "./upload-core.ts";
import {readSiteImage} from "./read-core.ts";
import {routeR2Request} from "./worker-routing.mjs";
type Env={R2_UPLOAD_ENABLED?:string;R2_OWNER_READ_ENABLED?:string;R2_PUBLIC_READ_ENABLED?:string;R2_ALLOWED_ORIGINS?:string;SUPABASE_PUBLIC_KEY:string;SUPABASE_SERVICE_KEY:string;ASSETS:Parameters<typeof createPrivateR2Adapter>[0]};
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
 const backendForRequest=()=>createTestingR2Backend({publicKey:env.SUPABASE_PUBLIC_KEY,serviceKey:env.SUPABASE_SERVICE_KEY});
 return routeR2Request(request,env,{
  async upload(req:Request,projectId:string,assetId:string,token:string){
   const backend=backendForRequest();
   const owner=await backend.verifiedOwner(token);
   if(!owner)return response(401,"authentication_required");
   const bytes=await boundedBody(req);
   if(!bytes)return response(400,"invalid_image_size");
   const adapter=createPrivateR2Adapter(env.ASSETS,{enabled:true});
   const result=await storeSiteImage({projectId,assetId,mime:req.headers.get("content-type")??"",bytes},{enabled:true,verifiedOwner:async()=>owner,reserve:backend.reserve,putOnce:adapter.putOnce,markStored:backend.markStored});
   return response(result.status,result.code);
  },
  async read(projectId:string,assetId:string,token:string|null){
   const backend=backendForRequest();
   const adapter=createPrivateR2Adapter(env.ASSETS,{enabled:true});
   return readSiteImage(projectId,assetId,{
    enabled:true,
    authorize:(p,a)=>token===null?backend.authorizePublicRead(p,a):backend.authorizeOwnerRead(token,p,a),
    lookup:backend.lookup,
    reserveRead:async(p)=>await backend.reserveDeliveryBudget(p) && await backend.reserveRead(),
    getOnce:adapter.getOnce
   });
  }
 });
}};
