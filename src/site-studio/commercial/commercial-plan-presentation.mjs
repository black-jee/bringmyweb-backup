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
export function priceLabel(reason){
 return personalReasons.has(reason)?"Private offer":reason==="introductory"?"First-purchase offer":"Regular price";
}
export function validateCatalogue(data,packageId){
 if(data?.review_only!==true||data.currency!=="INR"||data.package_id!==packageId||!Array.isArray(data.prices))throw Error("Invalid catalogue");
 const terms=new Set();
 return data.prices.map(row=>{
  if(!FIXED_TERMS.includes(row.days)||terms.has(row.days)||!Number.isSafeInteger(row.revision)||row.revision<1||!validMoney(row.first_minor)||!validMoney(row.standard_minor)||row.first_minor>row.standard_minor)throw Error("Invalid catalogue row");
  terms.add(row.days);
  const account=row.account_price;
  if(account!=null&&(!validMoney(account.due_minor)||account.due_minor>row.standard_minor||!["standard","introductory","personal"].includes(account.price_reason)||(account.price_reason==="standard"&&account.due_minor!==row.standard_minor)||(account.price_reason==="introductory"&&account.due_minor!==row.first_minor)||(account.price_reason!=="standard"&&account.due_minor>=row.standard_minor)))throw Error("Invalid account review");
  return {days:row.days,revision:row.revision,first_minor:row.first_minor,standard_minor:row.standard_minor,account_price:account?{due_minor:account.due_minor,price_reason:account.price_reason}:null};
 }).sort((a,b)=>a.days-b.days);
}
export function validateDraftReview(data,term){
 const exceptional=data?.price_reason==="exceptional";
 if(data?.review_only!==true||data.currency!=="INR"||data.days!==term||!validMoney(data.due_minor,exceptional?1:50000)||!validMoney(data.renewal_minor)||data.renewal_minor<data.due_minor||!Number.isSafeInteger(data.revision)||data.revision<1||!["standard","introductory","personal","personal_offer","exceptional"].includes(data.price_reason)||(data.price_reason==="standard"?data.due_minor!==data.renewal_minor:data.due_minor>=data.renewal_minor))throw Error("Invalid verified review");
 return data;
}
export function publishingCards(packageId,rows=[],quotes={}){
 const short=PROPOSED_SHORT_PLANS[packageId];
 const cards=REVIEW_TERMS.map(days=>{
  if(days===30)return short?{kind:"monthly",days,title:"Monthly",subtitle:"Keep it simple for one month",proposed:true,standardMinor:short.monthlyMinor,displayMinor:short.monthlyMinor}:null;
  const r=rows.find(row=>row.days===days);
  if(!r)return {kind:"fixed",days,title:days===90?"90-day access":"Annual",subtitle:days===90?"Build momentum for your business":"A full year of online presence",unavailable:true};
  const q=quotes[days];
  const due=q?.due_minor??r.account_price?.due_minor??r.standard_minor;
  const regular=q?.renewal_minor??r.standard_minor;
  const reason=q?.price_reason??r.account_price?.price_reason??"standard";
  return {kind:"fixed",days,title:days===90?"90-day access":"Annual",subtitle:days===90?"Build momentum for your business":"A full year of online presence",standardMinor:regular,displayMinor:due,firstMinor:r.first_minor,reason,verified:!!q,accountReviewed:!!r.account_price,changed:!!q&&(q.revision!==r.revision||q.renewal_minor!==r.standard_minor||(r.account_price&&q.due_minor!==r.account_price.due_minor))};
 }).filter(Boolean);
 const available=cards.filter(c=>Number.isSafeInteger(c.displayMinor)&&c.days>0&&!c.proposed);
 const lowest=available.length>1?available.reduce((a,b)=>a.displayMinor*b.days<=b.displayMinor*a.days?a:b):null;
 return cards.map(c=>({...c,bestDailyValue:lowest?.days===c.days,discountMinor:Number.isSafeInteger(c.standardMinor)&&Number.isSafeInteger(c.displayMinor)?Math.max(0,c.standardMinor-c.displayMinor):0}));
}
export function flexReview(packageId,mode,value){
 const rate=PROPOSED_SHORT_PLANS[packageId]?.flexDailyMinor;
 if(!rate)return null;
 const number=Number(value);
 const amount=Number.isFinite(number)?Math.max(0,number):0;
 // Parse decimal budget without binary floating-point rounding (never round up).
 const match=String(value??"").trim().match(/^(\d+)(?:\.(\d*))?$/);
 const budgetMinor=match?Math.min(Number.MAX_SAFE_INTEGER,Number(match[1])*100+Number((match[2]||"").slice(0,2).padEnd(2,"0"))):0;
 const days=Math.max(0,Math.min(30,Math.floor(mode==="budget"?budgetMinor/rate:amount)));
 return {days,dailyMinor:rate,totalMinor:days*rate,unspentMinor:mode==="budget"?budgetMinor-days*rate:null};
}
