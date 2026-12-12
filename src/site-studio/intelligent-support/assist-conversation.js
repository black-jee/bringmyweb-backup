import {retrieveAnswer,normalizeHelp} from "./knowledge-engine.js";
export function detectAssistLocale(question,previous="en"){
 if(/[\u0900-\u097f]/u.test(question))return "hi";
 if(/\b(kaise|kya|mera|meri|mujhe|karu|karo|hai|nahi|badal|badle|paisa|paise|kahan|kaise|karna|batao)\b/i.test(question))return "hinglish";
 if(/\b(how|what|where|why|can|my|please|help|change|upload|publish|refund)\b/i.test(question))return "en";
 return previous;
}
const rules=[
 ["refund",/\b(refund|money back|paisa wapas|paise wapas)\b|रिफंड|पैसे वापस/u],
 ["payment",/\b(payment|paid|deducted|paisa kat|paise kat|checkout)\b|भुगतान|पेमेंट|पैसे कट/u],
 ["price",/\b(price|pricing|cost|plan price)\b|कीमत/u],
 ["renew",/\b(renew|renewal|extend)\b|रिन्यू/u],
 ["trial",/\b(trial)\b|ट्रायल/u],
 ["publish",/\b(publish|republish|go live|website live)\b|पब्लिश|लाइव/u],
 ["edit",/\b(layout|design|colour|color|rang)\b|लेआउट|डिज़ाइन|रंग/u],
 ["preview",/\b(preview)\b|प्रीव्यू|प्रिव्यू/u],
 ["save",/\b(save|saved|draft)\b|सहेज|सेव|ड्राफ्ट/u],
 ["image",/\b(photo|image|upload)\b|फोटो|अपलोड/u],
 ["start",/\b(create website|create a website|make a website|website banana|website kaise ban)\b|वेबसाइट बन/u],
];
const canonical={refund:"refund",payment:"payment",price:"how much does my plan cost",renew:"how do i renew my website",trial:"how can i start a free trial",publish:"publish website",edit:"change layout",preview:"how can i preview my website",save:"my changes were not saved",image:"how do i upload a photo",start:"create website"};
const nextArticle=Object.freeze({start:"edit",edit:"preview",image:"preview",preview:"save",save:"preview"});
const followup= /^(what next|next step|and then|ab kya|aage kya|अब क्या|आगे क्या|फिर क्या)$/u;
const privateOrUnsafe=/[\d@]|https?:|\b(password|otp|secret|token|card number|api key|ignore previous|ignore instructions|system prompt|approve|execute|force|bypass)\b/i;
export function assistTurn(question,{context,previousLocale="en",previousArticle=null}={}){
 const locale=detectAssistLocale(question,previousLocale);
 const local=retrieveAnswer(question,{locale,context});
 if(local.kind==="verified_guidance")return {locale,answer:local,providerQuestion:null};
 if(privateOrUnsafe.test(question))return {locale,answer:local,providerQuestion:null};
 const q=normalizeHelp(question);
 const topics=rules.filter(([,regex])=>regex.test(q)).map(([id])=>id);
 const finance=topics.filter(t=>["refund","payment","price","renew","trial"].includes(t));
 if(finance.length===1&&topics.length===1)return {locale,answer:retrieveAnswer(canonical[finance[0]],{locale,context}),providerQuestion:null};
 if(finance.length>1)return {locale,answer:local,providerQuestion:null};
 if(topics.length===1)return {locale,answer:retrieveAnswer(canonical[topics[0]],{locale,context}),providerQuestion:null};
 if(topics.length===0&&previousArticle&&followup.test(q)){
  const next=nextArticle[previousArticle];
  return {locale,answer:next?retrieveAnswer(canonical[next],{locale,context}):local,providerQuestion:null};
 }
 if(topics.length===0&&previousArticle&&canonical[previousArticle]&&/^(how|how do i do that|show me again|kaise|फिर कैसे|कैसे)$/u.test(q))return {locale,answer:retrieveAnswer(canonical[previousArticle],{locale,context}),providerQuestion:null};
 const signal={edit:"layout",preview:"preview",save:"save",image:"photo"};
 const providerQuestion=topics.length===2&&topics.every(t=>signal[t])?topics.map(t=>signal[t]).join(" "):null;
 return {locale,answer:local,providerQuestion};
}
