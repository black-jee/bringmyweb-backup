// Transport only. Caller supplies server-side credentials and restricted adapters.
// No public deployment, scheduler, transfer initiation or automatic settlement.
import {createServer} from "node:http";
const MAX_BODY=262144;
export function createAffiliateWebhookServer({handleEvent,enabled=false,path="/affiliate-provider-events",maxConcurrent=4}={}){
 if(typeof handleEvent!=="function"||!["/affiliate-provider-events","/affiliate-payout-events"].includes(path)||!Number.isSafeInteger(maxConcurrent)||maxConcurrent<1||maxConcurrent>8)throw Error("invalid_webhook_configuration");
 let inFlight=0;
 const server=createServer(async(req,res)=>{
 const reply=(status,reason)=>{if(!res.destroyed&&!res.headersSent){res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store","Connection":"close"});res.end(JSON.stringify({reason}));}};
 if(req.url!==path){reply(404,"not_found");return;}
 if(req.method!=="POST"){reply(405,"method_not_allowed");return;}
 if(!enabled){reply(503,"disabled");return;}
 if(inFlight>=maxConcurrent){reply(503,"busy");return;}
 const signatures=req.headersDistinct?.["x-razorpay-signature"]??[];
 const signature=signatures.length===1?signatures[0]:null;
 if(typeof signature!=="string"||! /^[a-f0-9]{64}$/i.test(signature)){reply(401,"invalid_signature");return;}
 if(req.headers["content-encoding"]&&req.headers["content-encoding"]!=="identity"){reply(400,"unsupported_encoding");return;}
 const length=req.headers["content-length"];
 if(length!==undefined&&(!/^\d+$/.test(length)||Number(length)>MAX_BODY)){reply(413,"body_too_large");return;}
 inFlight++;
 try{
 const parts=[];let bytes=0;
 for await(const part of req){bytes+=part.length;if(bytes>MAX_BODY){reply(413,"body_too_large");req.destroy();return;}parts.push(part);}
 if(!bytes){reply(400,"invalid_body");return;}
 const result=await handleEvent(new Uint8Array(Buffer.concat(parts,bytes)),signature);
 const status=[200,400,401,503].includes(result?.status)?result.status:503;
 // Do not disclose provider details, internal identifiers or exception strings.
 reply(status,status===200?"accepted":status===400?"invalid_event":status===401?"unauthorized":"retry");
 }catch{reply(503,"retry");}
 finally{inFlight--;}
 });
 server.requestTimeout=15000;server.headersTimeout=10000;server.keepAliveTimeout=1000;
 return server;
}
