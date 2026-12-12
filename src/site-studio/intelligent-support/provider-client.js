// Optional connector, not mounted in the deployed UI. Only verified local text is displayed.
import {retrieveAnswer,articleView} from "./knowledge-engine.js";
import {KNOWLEDGE_ARTICLES,KNOWLEDGE_VERSION} from "./knowledge-catalogue.js";
export async function requestAssistedGuide({client,question,locale,context,consent=false,enabled=false,signal}={}){
 const local=retrieveAnswer(question,{locale,context});
 if(local.kind==="verified_guidance"||!enabled||!consent||!client||signal?.aborted||typeof question!=="string"||question.length>160||context?.entry==="refund")return local;
 try{
 const {data,error}=await client.functions.invoke("support-provider",{body:{question,locale:local.locale}});
 if(signal?.aborted)return local;
 if(error)return {...local,providerRoute:"unavailable"};
 if(!["provider","local"].includes(data?.route))return {...local,providerRoute:"unavailable"};
 const a=data.answer;
 if(a?.kind!=="verified_guidance"||a.version!==KNOWLEDGE_VERSION||a.locale!==local.locale||!["edit","preview","save","image"].includes(a.articleId))return local;
 const article=KNOWLEDGE_ARTICLES.find(x=>x.id===a.articleId&&x.revision===a.revision);
 if(!article)return local;
 const v=articleView(article,local.locale);
 return {kind:"verified_guidance",locale:local.locale,answer:v.body,articleId:v.id,revision:v.revision,references:v.sources,version:KNOWLEDGE_VERSION,providerRoute:data.route};
 }catch{return signal?.aborted?local:{...local,providerRoute:"unavailable"};}
}
