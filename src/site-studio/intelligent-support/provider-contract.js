// Provider-independent contract. Phase 04 never calls an external service.
// The only allowed provider output is selection of a source revision already retrieved.
// No free-form question, customer identifier, website data, financial record or secret is transmitted.
import {KNOWLEDGE_ARTICLES,KNOWLEDGE_VERSION} from "./knowledge-catalogue.js";
import {retrieveAnswer,articleView,safeLocale} from "./knowledge-engine.js";
export const PROVIDER_CONTRACT_VERSION=1;
export function createGroundedRequest(question,options={}){
 const answer=retrieveAnswer(question,options);
 if(answer.kind!=="verified_guidance")return null;
 const article=KNOWLEDGE_ARTICLES.find(a=>a.id===answer.articleId&&a.revision===answer.revision);
 if(!article)return null;
 const view=articleView(article,answer.locale);
 return Object.freeze({contract:PROVIDER_CONTRACT_VERSION,knowledgeVersion:KNOWLEDGE_VERSION,locale:answer.locale,candidates:Object.freeze([Object.freeze({articleId:view.id,revision:view.revision,title:view.title,body:view.body})])});
}
export function resolveProviderSelection(request,response){
 if(!request||request.contract!==PROVIDER_CONTRACT_VERSION||request.knowledgeVersion!==KNOWLEDGE_VERSION||!Array.isArray(request.candidates)||request.candidates.length!==1)return null;
 if(!response||typeof response!=="object"||Array.isArray(response)||Object.keys(response).sort().join(",")!=="articleId,revision"||!Number.isSafeInteger(response.revision))return null;
 const candidate=request.candidates[0];
 if(!candidate||typeof candidate!=="object"||Array.isArray(candidate)||response.articleId!==candidate.articleId||response.revision!==candidate.revision)return null;
 const article=KNOWLEDGE_ARTICLES.find(a=>a.id===response.articleId&&a.revision===response.revision);
 if(!article)return null;
 const v=articleView(article,safeLocale(request.locale));
 if(candidate.body!==v.body||candidate.title!==v.title)return null;
 return {kind:"verified_guidance",locale:safeLocale(request.locale),answer:v.body,articleId:v.id,revision:v.revision,references:v.sources,version:KNOWLEDGE_VERSION};
}
