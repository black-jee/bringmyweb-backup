import {retrieveAnswer,normalizeHelp,articleView,safeLocale} from "./knowledge-engine.js";
import {KNOWLEDGE_ARTICLES,KNOWLEDGE_VERSION} from "./knowledge-catalogue.js";
export function detectAssistLocale(question,previous="en"){
 if(/[\u0900-\u097f]/u.test(question))return "hi";
 if(/\b(namaste|namaskar|shukriya|dhanyavaad|dhanyavad|theek|thik|accha|achha|haan)\b/i.test(question))return "hinglish";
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
const socialPatterns=[
 ["hello",/^(hi+|hey+|hello|hii+|hiya|good (morning|afternoon|evening)|namaste|namaskar|नमस्ते|नमस्कार|हेलो|हाय)( there| ji)?$/u],
 ["thanks",/^(thanks|thank you|thank you so much|thx|shukriya|dhanyavaad|dhanyavad|धन्यवाद|शुक्रिया)( a lot)?$/u],
 ["identity",/^(who are you|what can you do|how can you help|what do you do|tum kaun ho|aap kaun hain|आप कौन हैं|तुम कौन हो|आप क्या कर सकते हैं)$/u],
 ["wellbeing",/^(how are you|how are you doing|kaise ho|aap kaise ho|आप कैसे हैं|कैसे हो)$/u],
 ["farewell",/^(bye|goodbye|see you|alvida|अलविदा)$/u],
 ["ack",/^(ok|okay|great|nice|perfect|got it|theek hai|thik hai|ठीक है|समझ गया)$/u]
];
const socialCopy={
 en:{hello:"Hi! I'm BringMyWeb Assist. I can help you build, edit or publish your website. What would you like to do today?",thanks:"You're welcome! I'm here whenever you need help with your website.",identity:"I'm BringMyWeb Assist, your website support guide. I can help with editing, previews, publishing, billing guidance and reaching our team.",wellbeing:"I'm here and ready to help! How's your website coming along?",farewell:"See you! Come back whenever you need help with your website.",ack:"Great! Let me know if you need help with the next step."},
 hi:{hello:"नमस्ते! मैं BringMyWeb Assist हूँ। वेबसाइट बनाने, बदलने या पब्लिश करने में आपकी मदद कर सकता हूँ। आज आप क्या करना चाहते हैं?",thanks:"आपका स्वागत है! वेबसाइट से जुड़ी मदद के लिए मैं यहाँ हूँ।",identity:"मैं BringMyWeb Assist हूँ। एडिटिंग, प्रीव्यू, पब्लिशिंग और बिलिंग संबंधी जानकारी में मदद कर सकता हूँ।",wellbeing:"मैं आपकी मदद के लिए तैयार हूँ! आपकी वेबसाइट कैसी चल रही है?",farewell:"फिर मिलेंगे! वेबसाइट से जुड़ी मदद के लिए वापस आइए।",ack:"बहुत बढ़िया! अगले चरण में मदद चाहिए तो बताइए।"},
 hinglish:{hello:"Namaste! Main BringMyWeb Assist hoon. Website banana, edit karna ya publish karna hai? Batao, aaj kaise madad karun?",thanks:"Koi baat nahi! Website mein aur madad chahiye toh batao.",identity:"Main BringMyWeb Assist hoon. Editing, preview, publishing, billing guidance aur support team tak pahunchne mein madad kar sakta hoon.",wellbeing:"Main madad ke liye ready hoon! Aapki website kaisi chal rahi hai?",farewell:"Phir milenge! Website ke liye kabhi bhi madad le sakte ho.",ack:"Badhiya! Agle step mein help chahiye toh batao."}
};
const nextArticle=Object.freeze({start:"edit",edit:"preview",image:"preview",preview:"save",save:"preview"});
const followup= /^(what next|next step|and then|ab kya|aage kya|अब क्या|आगे क्या|फिर क्या)$/u;
const privateOrUnsafe=/[\d@]|https?:|\b(password|otp|secret|token|card number|api key|ignore previous|ignore instructions|system prompt|approve|execute|force|bypass)\b/i;
export function assistTurn(question,{context,previousLocale="en",previousArticle=null}={}){
 const locale=detectAssistLocale(question,previousLocale);
 const local=retrieveAnswer(question,{locale,context});
 if(local.kind==="verified_guidance")return {locale,answer:local,providerQuestion:null};
 if(privateOrUnsafe.test(question))return {locale,answer:local,providerQuestion:null};
 const q=normalizeHelp(question);
 const social=socialPatterns.find(([,pattern])=>pattern.test(q));
 if(social)return {locale,answer:{...local,kind:"conversation",answer:socialCopy[locale][social[0]]},providerQuestion:null};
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
 return {locale,answer:providerQuestion?composeAssistGuidance(topics,locale):local,providerQuestion,topics:providerQuestion?topics:[]};
}

const editingIds=new Set(["edit","preview","save","image"]);
const planLabels={en:"Here are the steps:",hi:"ये चरण अपनाएँ:",hinglish:"Ye steps follow karo:"};
// A model may prioritize an approved guide, never supply arbitrary instructions.
export function composeAssistGuidance(topics,locale="en",preferred=null){
 const language=safeLocale(locale);
 const ids=Array.isArray(topics)?[...new Set(topics)]:[];
 if(ids.length!==2||ids.some(id=>!editingIds.has(id)))return retrieveAnswer("",{locale:language});
 if(ids.includes(preferred))ids.sort((a,b)=>Number(b===preferred)-Number(a===preferred));
 const guides=ids.map(id=>articleView(KNOWLEDGE_ARTICLES.find(a=>a.id===id),language));
 return {kind:"conversation",locale:language,answer:planLabels[language]+"\n\n"+guides.map((g,i)=>(i+1)+". "+g.body).join("\n\n"),articleId:ids[ids.length-1],articleIds:ids,version:KNOWLEDGE_VERSION,references:guides.flatMap(g=>g.sources)};
}
const actionScreens=Object.freeze({start:"templates",edit:"sites",preview:"sites",save:"sites",image:"sites",publish:"sites",bio:"sites",skill:"sites",payment:"billing",status:"billing",price:"billing",renew:"billing",trial:"sites",cancel:"billing"});
const actionLabels={en:{sites:"Open My Sites",templates:"Explore templates",billing:"Open Billing",contact:"Contact our team"},hi:{sites:"My Sites खोलें",templates:"Templates देखें",billing:"Billing खोलें",contact:"टीम से संपर्क करें"},hinglish:{sites:"My Sites kholo",templates:"Templates dekho",billing:"Billing kholo",contact:"Team se baat karo"}};
export function assistAction(answer){
 if(!answer||!(answer.kind==="verified_guidance"||answer.kind==="conversation"))return null;
 const id=answer.articleId;
 const screen=id==="refund"||id==="human"?"contact":Object.hasOwn(actionScreens,id)?actionScreens[id]:null;
 return screen?{screen,label:actionLabels[safeLocale(answer.locale)][screen]}:null;
}
