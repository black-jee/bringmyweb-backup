import {KNOWLEDGE_ARTICLES,KNOWLEDGE_VERSION,LOCALES} from "./knowledge-catalogue.js";
export const FALLBACK=Object.freeze({en:"I don't have a verified answer to that question. Try the Help Centre or contact our team. Account-specific payments, access and refunds must be checked in the existing product.",hi:"इस सवाल का सत्यापित जवाब उपलब्ध नहीं है। Help Centre देखें या टीम से संपर्क करें। खाते के भुगतान, access और रिफंड की जांच मौजूदा सिस्टम में करें।",hinglish:"Is question ka verified answer nahi mila. Help Centre dekho ya team se baat karo. Account ke payment, access aur refund existing system mein check karo."});
export function normalizeHelp(value){return typeof value==="string"?value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu," ").replace(/\s+/g," ").trim():"";}
export function safeLocale(locale){return LOCALES.includes(locale)?locale:"en";}
const knownPackages=new Set(["tpl_biostudio_v1","tpl_skillbridge_education_v1"]);
export function knowledgeContext({packageId,entry}={}){return Object.freeze({packageId:knownPackages.has(packageId)?packageId:null,entry:["refund","website","general"].includes(entry)?entry:"general"});}
export function articleView(article,locale="en"){const t=article.translations[safeLocale(locale)];return {id:article.id,category:article.category,revision:article.revision,title:t.title,body:t.body,keywords:Object.values(article.translations).flatMap(x=>x.aliases).join(" "),sources:article.sources,packageId:article.packageId};}
export function searchKnowledge(query,{category="All",locale="en",context={}}={}){
 const tokens=normalizeHelp(query).split(" ").filter(Boolean);const safe=knowledgeContext(context);
 return KNOWLEDGE_ARTICLES.filter(a=>category==="All"||a.category===category).map(a=>{
  const view=articleView(a,locale),title=normalizeHelp(view.title);
  const hay=normalizeHelp(Object.values(a.translations).map(x=>[x.title,x.body,...x.aliases].join(" ")).join(" ")+" "+a.category);
  return {view,matched:tokens.every(t=>hay.includes(t)),score:tokens.reduce((s,t)=>s+(title.includes(t)?3:hay.includes(t)?1:0),0)+(safe.packageId&&a.packageId===safe.packageId?0.25:0)};
 }).filter(x=>x.matched).sort((a,b)=>b.score-a.score).map(x=>x.view);
}
const enquiryAliases=new Set(["where are my customer enquiries","where are my enquiries","customer enquiries","enquiry inbox","enquiries","enquiry kahan hai","customer enquiry kahan hai","ग्राहक पूछताछ कहां है","पूछताछ कहां है"].map(normalizeHelp));
const extraAliases=Object.freeze({"start":["how can i create a website","how to make a website","मैं वेबसाइट कैसे बनाऊं","website kaise banau"],"edit":["how can i change my layout","how can i change my layout please","how to change my website design","मैं लेआउट कैसे बदलूं","layout kaise change karu"],"publish":["how can i publish my website","how do i make my website live","मेरी वेबसाइट लाइव कैसे होगी","website live kaise karu"],"payment":["my money was deducted","money deducted but website not live","पैसे कट गए लेकिन वेबसाइट लाइव नहीं हुई","paise kat gaye website live nahi hui"],"refund":["how can i request a refund","रिफंड के लिए अनुरोध कैसे करें","refund request kaise karu"],"price":["how much does my plan cost","वर्तमान कीमत कैसे देखें","plan ka price kaise dekhu"],"renew":["how do i renew my website","वेबसाइट का प्लान कैसे रिन्यू करें","website renew kaise karu"],"trial":["how can i start a free trial","फ्री ट्रायल कैसे शुरू करें","trial kaise start karu"],"cancel":["i closed checkout","मैंने चेकआउट बंद कर दिया","checkout band kar diya"],"preview":["how can i preview my website","वेबसाइट का प्रीव्यू कैसे देखें","website preview kaise dekhu"],"save":["my changes were not saved","मेरे बदलाव सहेजे नहीं गए","changes save nahi hue"],"image":["how do i upload a photo","मैं फोटो कैसे अपलोड करूं","photo kaise upload karu"],"status":["how do i check payment status","भुगतान की स्थिति कैसे देखें","payment status kaise check karu"],"human":["i need human support","मुझे टीम से बात करनी है","mujhe support se baat karni hai"]});
// Exact, curated intent matching only. Search matches are not authority to answer.
// Unknown or mixed questions are deliberately not sent to a provider.
export function retrieveAnswer(question,{locale="en",context={}}={}){
 const language=safeLocale(locale),q=normalizeHelp(question),safe=knowledgeContext(context);
 const fallback=()=>({kind:"unknown",locale:language,answer:FALLBACK[language],references:[],version:KNOWLEDGE_VERSION});
 if(typeof question!=="string"||question.length>1000||!q)return fallback();
 let matches=KNOWLEDGE_ARTICLES.filter(a=>Object.values(a.translations).some(t=>[t.title,...t.aliases].some(alias=>normalizeHelp(alias)===q))||(extraAliases[a.id]||[]).some(alias=>normalizeHelp(alias)===q));
 if(enquiryAliases.has(q))matches=KNOWLEDGE_ARTICLES.filter(a=>a.packageId&&a.packageId===safe.packageId);
 if(matches.length!==1)return fallback();
 const article=matches[0];
 if(article.packageId&&safe.packageId&&article.packageId!==safe.packageId)return fallback();
 const v=articleView(article,language);
 return {kind:"verified_guidance",locale:language,answer:v.body,articleId:v.id,revision:v.revision,references:v.sources,version:KNOWLEDGE_VERSION};
}
