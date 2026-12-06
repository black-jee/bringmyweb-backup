// Review-only binding adapter. Not a public Worker or a deployed route.
// Call only after authenticated authorization and transactional quota reservation.
const KEY=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/ast_[A-Za-z0-9_-]{4,64}$/i;
const MAX=3*1024*1024;
const TYPES=new Set(["image/jpeg","image/png","image/webp","image/avif"]);
export function createPrivateR2Adapter(bucket,{enabled=false}={}){
 function guard(key){if(!enabled||!bucket||!KEY.test(key))throw new Error("R2 access unavailable");}
 return {
  async putOnce(key,bytes,mime){
   guard(key);
   if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>MAX||!TYPES.has(mime))throw new Error("Invalid image");
   const stored=await bucket.put(key,bytes,{onlyIf:{etagDoesNotMatch:"*"},httpMetadata:{contentType:mime,cacheControl:"private, no-store"}});
   return !!stored&&stored.size===bytes.length;
  },
  // Only call after the server has established a durable cleanup claim
  // and excluded any in-flight PUT for this immutable key.
  // DELETE success alone is not a receipt; caller must reserve a Class B
  // operation and independently confirm absence with headOnce.
  async deleteOnce(key){
   guard(key);
   await bucket.delete(key);
  },
  async headOnce(key){
   guard(key);
   const object=await bucket.head(key);
   if(object===null)return null;
   if(!object||!Number.isSafeInteger(object.size)||object.size<0)throw new Error("Invalid R2 metadata");
   return {size:object.size};
  },
  async getOnce(key,maxBytes){
   guard(key);
   if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>MAX)throw new Error("Invalid read limit");
   const object=await bucket.get(key);
   if(!object||!object.body)return null;
   if(object.size!==maxBytes||!TYPES.has(object.httpMetadata?.contentType)){
    await object.body.cancel();return null;
   }
   const reader=object.body.getReader();
   const bytes=new Uint8Array(maxBytes);
   let offset=0;
   try{
    while(true){
     const {done,value}=await reader.read();
     if(done)break;
     if(!(value instanceof Uint8Array)||offset+value.length>maxBytes){await reader.cancel();return null;}
     bytes.set(value,offset);offset+=value.length;
    }
   }finally{reader.releaseLock();}
   return offset===maxBytes?{bytes,mime:object.httpMetadata.contentType}:null;
  }
 };
}
