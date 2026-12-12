// Server-only: map a restricted vocabulary to repository-owned intent IDs.
// Never send user text or inferred account state to an external provider.
import {retrieveAnswer,normalizeHelp,safeLocale} from "../../../src/site-studio/intelligent-support/knowledge-engine.js";
import {KNOWLEDGE_ARTICLES,KNOWLEDGE_VERSION} from "../../../src/site-studio/intelligent-support/knowledge-catalogue.js";
import {articleView} from "../../../src/site-studio/intelligent-support/knowledge-engine.js";
const signals=Object.freeze({
 layout:["layout","design","colour","color","रंग","लेआउट","badle","badal"],
 preview:["preview","प्रिव्यू","प्रीव्यू"],
 save:["save","draft","सहेजें","सेव","ड्राफ्ट"],
 photo:["photo","image","upload","फोटो","अपलोड"],
});
const groups=Object.freeze({layout:["edit"],preview:["preview"],save:["save"],photo:["image"]});
const filler=new Set("how can i do to my the website a please want need help me with change check see before after open use in editor on is not working failed kaise kare karu karna hai mera meri mein me nahi kya मुझे कैसे करें करना है मेरी मेरा वेबसाइट में नहीं बदलें देखें दिखाएं".split(" "));
export function classifyQuestion(question,locale="en"){
 const language=safeLocale(locale);
 const fallback=retrieveAnswer("",{locale:language});
 if(typeof question!=="string"||question.length>1000||!question.trim())return {answer:fallback,request:null};
 // Reject symbols, numerals, invisible controls, identifiers and non-allowlisted words for assisted retrieval.
 // Exact known answers require no provider.
 const direct=retrieveAnswer(question,{locale:language});
 if(direct.kind==="verified_guidance")return {answer:direct,request:null};
 if(!/^[\p{L}\p{M}\s?!.,।]+$/u.test(question))return {answer:fallback,request:null};
 const words=normalizeHelp(question).split(" ");
 if(words.length>24||words.some(w=>!filler.has(w)&&!Object.values(signals).some(list=>list.includes(w))))return {answer:fallback,request:null};
 const matched=Object.entries(signals).filter(([,list])=>words.some(w=>list.includes(w))).map(([k])=>k);
 // Single-topic natural wording: resolve locally. Mixed editing topics may select an article,
 // but must never enter payment, account, publishing, or refund intents.
 if(matched.length===1){
  const a=KNOWLEDGE_ARTICLES.find(a=>a.id===groups[matched[0]][0]);const v=articleView(a,language);
  return {answer:{kind:"verified_guidance",locale:language,answer:v.body,articleId:v.id,revision:v.revision,references:v.sources,version:KNOWLEDGE_VERSION},request:null};
 }
 if(matched.length!==2)return {answer:fallback,request:null};
 const candidates=matched.map(k=>{const a=KNOWLEDGE_ARTICLES.find(a=>a.id===groups[k][0]);return Object.freeze({articleId:a.id,revision:a.revision});});
 return {answer:fallback,request:Object.freeze({version:KNOWLEDGE_VERSION,locale:language,signals:Object.freeze(matched),candidates:Object.freeze(candidates)})};
}
export function resolveSelection(request,value){
 if(!request||request.version!==KNOWLEDGE_VERSION||!Array.isArray(request.candidates)||!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).sort().join(",")!=="articleId,revision")return null;
 if(!request.candidates.some(c=>c.articleId===value.articleId&&c.revision===value.revision))return null;
 if(!Object.values(groups).flat().includes(value.articleId))return null;
 const a=KNOWLEDGE_ARTICLES.find(a=>a.id===value.articleId&&a.revision===value.revision);
 if(!a)return null;const v=articleView(a,request.locale);
 return {kind:"verified_guidance",locale:safeLocale(request.locale),answer:v.body,articleId:v.id,revision:v.revision,references:v.sources,version:KNOWLEDGE_VERSION};
}
