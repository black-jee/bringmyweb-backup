// Shared, review-only customer plan model. Amounts are integer INR paise.
// Monthly is an explicitly separate fixed-duration proposal, not 30-day Flex.
export const FIXED_TERMS=Object.freeze([90,365]);
export const REVIEW_TERMS=Object.freeze([30,90,365]);
export const PROPOSED_SHORT_PLANS=Object.freeze({
 "tpl_biostudio_v1":Object.freeze({monthlyMinor:39900,flexDailyMinor:1500}),
 "tpl_skillbridge_education_v1":Object.freeze({monthlyMinor:49900,flexDailyMinor:1900})
});
const validMoney=(v,min=50000)=>Number.isSafeInteger(v)&&v>=min&&v<=10000000;
const personalReasons=new Set(["personal","personal_offer","exceptional"]);
const validExceptional=(due,regular,bps)=>validMoney(due,5000)&&validMoney(regular)&&Number.isSafeInteger(bps)&&bps>=1&&bps<=9000&&due===Math.ceil(regular*(10000-bps)/10000);
export function priceLabel(reason){
 return personalReasons.has(reason)?"Private offer":reason==="introductory"?"First-purchase offer":"Regular price";
}
export function validateCatalogue(data,packageId){
 if(data?.review_only!==true||data.currency!=="INR"||data.package_id!==packageId||!Array.isArray(data.prices)||(data.payment_enabled!==undefined&&typeof data.payment_enabled!=="boolean"))throw Error("Invalid catalogue");
 const terms=new Set();
 return data.prices.map(row=>{
  if(!FIXED_TERMS.includes(row.days)||terms.has(row.days)||!Number.isSafeInteger(row.revision)||row.revision<1||!validMoney(row.first_minor)||!validMoney(row.standard_minor)||row.first_minor>row.standard_minor)throw Error("Invalid catalogue row");
  terms.add(row.days);
  const account=row.account_price;
  if(account!=null&&(!["standard","introductory","personal","exceptional"].includes(account.price_reason)||!(account.price_reason==="exceptional"?validExceptional(account.due_minor,row.standard_minor,account.discount_bps):validMoney(account.due_minor)&&account.discount_bps==null)||account.due_minor>row.standard_minor||(account.price_reason==="standard"&&account.due_minor!==row.standard_minor)||(account.price_reason==="introductory"&&account.due_minor!==row.first_minor)||(account.price_reason!=="standard"&&account.due_minor>=row.standard_minor)))throw Error("Invalid account review");
  const campaign=row.campaign;
  if(campaign!=null&&(typeof campaign.title!=="string"||campaign.title.length<3||campaign.title.length>80||typeof campaign.ends_at!=="string"||!Number.isFinite(Date.parse(campaign.ends_at))))throw Error("Invalid campaign");
  return {days:row.days,revision:row.revision,first_minor:row.first_minor,standard_minor:row.standard_minor,campaign:campaign?{title:campaign.title,ends_at:campaign.ends_at}:null,account_price:account?{due_minor:account.due_minor,price_reason:account.price_reason,discount_bps:account.discount_bps??null}:null};
 }).sort((a,b)=>a.days-b.days);
}
export function validateDraftReview(data,term){
 const exceptional=data?.price_reason==="exceptional";
 if(data?.review_only!==true||data.currency!=="INR"||data.days!==term||!(exceptional?validExceptional(data.due_minor,data.renewal_minor,data.discount_bps):validMoney(data.due_minor)&&data.discount_bps==null)||!validMoney(data.renewal_minor)||data.renewal_minor<data.due_minor||!Number.isSafeInteger(data.revision)||data.revision<1||!["standard","introductory","personal","personal_offer","exceptional"].includes(data.price_reason)||(data.price_reason==="standard"?data.due_minor!==data.renewal_minor:data.due_minor>=data.renewal_minor))throw Error("Invalid verified review");
 return data;
}
// Older installed catalogue lacks separate short-term products. Retain clearly
// marked proposals until the final unified catalogue is installed.
export function shortPlanReview(data,packageId){
 const fallback=PROPOSED_SHORT_PLANS[packageId];
 const monthly=data?.monthly,flex=data?.flex;
 const hasMonthly=!!data&&Object.prototype.hasOwnProperty.call(data,"monthly");
 const hasFlex=!!data&&Object.prototype.hasOwnProperty.call(data,"flex");
 const campaign=(v,rate)=>{if(v.regular_minor===undefined&&v.campaign==null)return {regularMinor:rate,campaign:null};if(!validMoney(v.regular_minor,1000)||v.regular_minor<rate||(v.kind==="flex"&&v.regular_minor>10000))throw Error("Invalid regular short-plan price");const c=v.campaign;if(c==null){if(v.regular_minor!==rate)throw Error("Unexplained short-plan discount");return {regularMinor:rate,campaign:null};}if(v.regular_minor<=rate||typeof c.title!=="string"||c.title.length<3||c.title.length>80||typeof c.ends_at!=="string"||!Number.isFinite(Date.parse(c.ends_at)))throw Error("Invalid short-plan campaign");return {regularMinor:v.regular_minor,campaign:{title:c.title,ends_at:c.ends_at}};};
 const reviewed=(v,kind)=>v?.kind===kind&&v.review_only===true&&typeof v.payment_enabled==="boolean"&&(!v.payment_enabled||data.payment_enabled===true)&&Number.isSafeInteger(v.revision)&&v.revision>0;
 if(hasMonthly&&monthly!==null&&(!reviewed(monthly,"monthly")||monthly.sku!=="commercial_test_monthly"||monthly.days!==30||!validMoney(monthly.amount_minor,1000)))throw Error("Invalid monthly catalogue");
 if(hasFlex&&flex!==null&&(!reviewed(flex,"flex")||flex.sku!=="commercial_test_flex"||flex.max_days!==30||!validMoney(flex.daily_minor,1000)||flex.daily_minor>10000))throw Error("Invalid Flex catalogue");
 return {
  monthly:hasMonthly?(monthly?{amountMinor:monthly.amount_minor,...campaign(monthly,monthly.amount_minor),revision:monthly.revision,source:"catalogue",paymentEnabled:monthly.payment_enabled}:null):fallback?{amountMinor:fallback.monthlyMinor,source:"proposal"}:null,
  flex:hasFlex?(flex?{dailyMinor:flex.daily_minor,...campaign(flex,flex.daily_minor),revision:flex.revision,source:"catalogue",paymentEnabled:flex.payment_enabled}:null):fallback?{dailyMinor:fallback.flexDailyMinor,source:"proposal"}:null
 };
}
export function publishingCards(packageId,rows=[],quotes={},shortPlans=shortPlanReview(null,packageId)){
 const monthly=shortPlans.monthly;
 const cards=REVIEW_TERMS.map(days=>{
  if(days===30)return monthly?{kind:"monthly",days,title:"Monthly",subtitle:"Keep it simple for one month",proposed:monthly.paymentEnabled!==true,paymentEnabled:monthly.paymentEnabled===true,standardMinor:monthly.regularMinor??monthly.amountMinor,displayMinor:monthly.amountMinor,campaign:monthly.campaign??null,source:monthly.source,revision:monthly.revision}:null;
  const r=rows.find(row=>row.days===days);
  if(!r)return {kind:"fixed",days,title:days===90?"90-day access":"Annual",subtitle:days===90?"Build momentum for your business":"A full year of online presence",unavailable:true};
  const q=quotes[days];
  const due=q?.due_minor??r.account_price?.due_minor??r.standard_minor;
  const regular=q?.renewal_minor??r.standard_minor;
  const reason=q?.price_reason??r.account_price?.price_reason??"standard";
  return {kind:"fixed",days,title:days===90?"90-day access":"Annual",subtitle:days===90?"Build momentum for your business":"A full year of online presence",standardMinor:regular,displayMinor:due,firstMinor:r.first_minor,reason,campaign:reason==="introductory"&&due===r.first_minor&&(!q||q.revision===r.revision)?r.campaign:null,verified:!!q,accountReviewed:!!r.account_price,changed:!!q&&(q.revision!==r.revision||q.renewal_minor!==r.standard_minor||(r.account_price&&q.due_minor!==r.account_price.due_minor))};
 }).filter(Boolean);
 const available=cards.filter(c=>Number.isSafeInteger(c.displayMinor)&&c.days>0&&!c.proposed);
 const lowest=available.length>1?available.reduce((a,b)=>a.displayMinor*b.days<=b.displayMinor*a.days?a:b):null;
 return cards.map(c=>({...c,bestDailyValue:lowest?.days===c.days,discountMinor:Number.isSafeInteger(c.standardMinor)&&Number.isSafeInteger(c.displayMinor)?Math.max(0,c.standardMinor-c.displayMinor):0}));
}
export function flexReview(packageId,mode,value,shortPlans=shortPlanReview(null,packageId)){
 const rate=shortPlans.flex?.dailyMinor;
 if(!rate)return null;
 const number=Number(value);
 const amount=Number.isFinite(number)?Math.max(0,number):0;
 // Parse decimal budget without binary floating-point rounding (never round up).
 const match=String(value??"").trim().match(/^(\d+)(?:\.(\d*))?$/);
 const budgetMinor=match?Math.min(Number.MAX_SAFE_INTEGER,Number(match[1])*100+Number((match[2]||"").slice(0,2).padEnd(2,"0"))):0;
 const days=Math.max(0,Math.min(30,Math.floor(mode==="budget"?budgetMinor/rate:amount)));
 return {days,dailyMinor:rate,totalMinor:days*rate,unspentMinor:mode==="budget"?budgetMinor-days*rate:null};
}

// A customer action is a selection only. It cannot reserve or charge money.
// The exact owned draft's checkout state and server quote must still be read.
export function selectedPublishingTerm(choice,state){
 if(!choice||state?.enabled!==true||state.reservation)return null;
 if(choice.kind==="monthly"&&choice.days===30&&state.monthly_enabled===true)return {term:"monthly",flex:null};
 if(choice.kind==="fixed"&&FIXED_TERMS.includes(choice.days))return {term:String(choice.days),flex:null};
 if(choice.kind==="flex"&&state.flex_enabled===true&&Number.isInteger(choice.days)&&choice.days>=1&&choice.days<=30&&Number.isSafeInteger(choice.totalMinor)&&choice.totalMinor>=1000&&choice.totalMinor<=300000&&(choice.unspentMinor===null||Number.isSafeInteger(choice.unspentMinor)&&choice.unspentMinor>=0&&Number.isSafeInteger(choice.totalMinor+choice.unspentMinor)))return {term:String(choice.days),flex:{due_minor:choice.totalMinor,unspent_budget_minor:choice.unspentMinor}};
 return null;
}
